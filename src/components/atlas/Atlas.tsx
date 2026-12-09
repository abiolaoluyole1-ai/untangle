"use client";

import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { AlertTriangle, ArrowLeft, Check, ChevronRight, Copy, ExternalLink, FileCode2, FileDown, Folder, FolderOpen, Layers, Network, Package, RefreshCcw, Search, Trash2, X, Zap } from "lucide-react";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { fmt, insights, type Insights } from "@/lib/insights";
import type { Graph } from "@/lib/types";
import { buildView, isDense, layout, NODE_H, NODE_W, startPrefix, type VNode } from "./layout";

export interface AtlasMeta { id: string; title: string; repo: string | null; source: "github" | "upload"; created: string; views: number }

const LANG_COLORS: Record<string, string> = { TypeScript: "#3b82f6", JavaScript: "#fbbf24", Python: "#34d399", Vue: "#4ade80", Svelte: "#fb923c", CSS: "#c084fc", HTML: "#f87171", Go: "#00b4f0" };

// ---------- map boxes ----------
type NodeData = VNode & { sub: string; state: "normal" | "hi" | "dim" | "sel"; vertical: boolean } & Record<string, unknown>;
const Box = memo(function Box({ data }: NodeProps<Node<NodeData>>) {
  const d = data;
  const folder = d.kind === "folder";
  const Icon = folder ? Folder : d.kind === "outside" ? (d.file === undefined ? FolderOpen : FileCode2) : FileCode2;
  const sel = d.state === "sel";
  const base = sel ? "bg-cyan text-ink border-cyan shadow-[0_16px_30px_-12px_rgba(0,180,240,.7)]"
    : folder ? "bg-[linear-gradient(120deg,#1a2630_0%,#05080b_70%)] text-white border-transparent shadow-[0_14px_26px_-14px_rgba(5,8,11,.75)]"
    : d.kind === "outside" ? "bg-slate text-ink border-dashed border-line-2"
    : "bg-white text-ink shadow-[0_12px_24px_-16px_rgba(14,26,36,.55)] " + (d.tone === "dead" ? "border-coral/70" : d.tone === "loop" ? "border-amber/70" : d.tone === "core" ? "border-cyan" : d.state === "hi" ? "border-cyan/70" : "border-line");
  const subColor = sel ? "text-ink/70" : folder ? "text-white/60" : "text-muted";
  return (
    <div style={{ width: NODE_W, height: NODE_H }} className={`rounded-[30px] border-[1.5px] ${base} pl-5 pr-4 flex flex-col justify-center transition-opacity ${d.state === "dim" ? "opacity-25" : ""} cursor-pointer`}>
      <Handle type="target" position={d.vertical ? Position.Top : Position.Left} className="!w-1.5 !h-1.5 !min-w-0 !border-0 !bg-line-2 !opacity-0" />
      <div className="flex items-center gap-1.5 min-w-0">
        {d.tone && !sel && <span className={`w-2 h-2 rounded-full shrink-0 ${d.tone === "dead" ? "bg-coral" : d.tone === "loop" ? "bg-amber" : "bg-cyan"}`} />}
        <Icon size={13} className={`shrink-0 ${folder ? "text-cyan" : sel ? "text-ink" : "text-muted"}`} />
        <span className="font-mono text-[12.5px] font-semibold truncate">{d.label}</span>
      </div>
      <p className={`mt-0.5 text-[11px] truncate ${subColor}`}>{d.sub}</p>
      <Handle type="source" position={d.vertical ? Position.Bottom : Position.Right} className="!w-1.5 !h-1.5 !min-w-0 !border-0 !bg-line-2 !opacity-0" />
    </div>
  );
});
const nodeTypes = { box: Box };

// ---------- the explorer ----------
function Explorer({ g, ins, meta }: { g: Graph; ins: Insights; meta: AtlasMeta }) {
  const flow = useReactFlow();
  const home = useMemo(() => startPrefix(g), [g]);
  const [prefix, setPrefix] = useState(home);
  const [flat, setFlat] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<"insights" | "file">("insights");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const canFlat = g.files.length <= 250;

  const [vertical, setVertical] = useState(false);
  useEffect(() => { const mq = window.matchMedia("(max-width: 640px)"); const set = () => setVertical(mq.matches); set(); mq.addEventListener("change", set); return () => mq.removeEventListener("change", set); }, []);
  const view = useMemo(() => buildView(g, ins, prefix, flat), [g, ins, prefix, flat]);
  const dense = isDense(view);
  const positions = useMemo(() => layout(view, vertical), [view, vertical]);

  const selKey = selected !== null ? view.nodes.find((n) => n.file === selected)?.id ?? null : null;
  const linked = useMemo(() => {
    const s = new Set<string>();
    if (!selKey) return s;
    for (const e of view.edges) { if (e.source === selKey) s.add(e.target); if (e.target === selKey) s.add(e.source); }
    return s;
  }, [view, selKey]);

  const nodes: Node<NodeData>[] = useMemo(() => view.nodes.map((n) => {
    const sub = n.kind === "folder" ? `${n.files} files · ${fmt(n.lines)} lines`
      : n.file !== undefined ? (n.tone === "dead" ? "not imported anywhere" : n.tone === "loop" ? "part of an import loop" : `used by ${ins.inDeg[n.file]} · uses ${ins.outDeg[n.file]} · ${fmt(g.files[n.file].n)} lines`)
      : "outside this folder";
    const state: NodeData["state"] = !selKey ? "normal" : n.id === selKey ? "sel" : linked.has(n.id) ? "hi" : "dim";
    return { id: n.id, type: "box", position: positions.get(n.id) ?? { x: 0, y: 0 }, data: { ...n, sub: n.kind === "outside" && n.file !== undefined ? n.path : sub, state, vertical: vertical && !dense }, draggable: false };
  }), [view, positions, selKey, linked, ins, g, vertical, dense]);

  const maxW = Math.max(1, ...view.edges.map((e) => e.weight));
  const edges: Edge[] = useMemo(() => view.edges.map((e) => {
    const hot = selKey && (e.source === selKey || e.target === selKey);
    const color = hot ? "#00b4f0" : selKey ? "#e6eef3" : "#b3c4cf";
    return {
      id: e.id, source: e.source, target: e.target, animated: !!hot, hidden: dense && !hot,
      style: { stroke: color, strokeWidth: hot ? 2.4 : 1.1 + (2.4 * Math.log1p(e.weight)) / Math.log1p(maxW) },
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
      zIndex: hot ? 2 : 0,
    };
  }), [view, selKey, maxW, dense]);

  useEffect(() => { const t = setTimeout(() => flow.fitView({ padding: 0.12, duration: 350, maxZoom: 1.1 }), 30); return () => clearTimeout(t); }, [prefix, flat, flow, vertical]);

  const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
  const focusFile = useCallback((i: number) => {
    setSelected(i); setTab("file"); setFlat(false);
    setPrefix(dirOf(g.files[i].p));
    setTimeout(() => { const n = flow.getNode(g.files[i].p); if (n) flow.setCenter(n.position.x + NODE_W / 2, n.position.y + NODE_H / 2, { zoom: 1, duration: 450 }); }, 120);
  }, [flow, g]);

  const onNodeClick = (_: unknown, node: Node<NodeData>) => {
    const d = node.data;
    if (d.kind === "folder") { setPrefix(d.path); setSelected(null); return; }
    if (d.file !== undefined) {
      if (d.kind === "outside") { focusFile(d.file); return; }
      setSelected(d.file === selected ? null : d.file); setTab("file"); return;
    }
    setPrefix(d.path); setSelected(null);
  };

  const crumbs = prefix ? prefix.split("/").map((s, i, a) => ({ label: s, path: a.slice(0, i + 1).join("/") })) : [];
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return g.files.map((f, i) => ({ f, i })).filter(({ f }) => f.p.toLowerCase().includes(t)).sort((a, b) => a.f.p.length - b.f.p.length).slice(0, 8);
  }, [q, g]);

  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };
  const langTotal = Object.values(g.languages).reduce((s, n) => s + n, 0) || 1;
  const langs = Object.entries(g.languages).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const FileLink = ({ i, note }: { i: number; note?: string }) => (
    <button onClick={() => focusFile(i)} className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-full hover:bg-slate group">
      <FileCode2 size={14} className="text-muted shrink-0" />
      <span className="font-mono text-[12.5px] truncate flex-1"><span className="text-muted">{dirOf(g.files[i].p) ? dirOf(g.files[i].p) + "/" : ""}</span>{g.files[i].p.split("/").pop()}</span>
      {note && <span className="text-[11px] text-muted shrink-0 tnum">{note}</span>}
    </button>
  );

  const Section = ({ Icon, tone, title, count, children, hint }: { Icon: typeof Zap; tone: string; title: string; count?: number; hint?: string; children: React.ReactNode }) => (
    <section className="pt-5">
      <h3 className="flex items-center gap-2 px-1 text-sm font-bold"><span className={`grid place-items-center w-6 h-6 rounded-md ${tone}`}><Icon size={13} /></span>{title}{count !== undefined && <span className="ml-auto font-mono text-xs text-muted tnum">{count}</span>}</h3>
      {hint && <p className="px-1 mt-1 text-xs text-muted leading-relaxed">{hint}</p>}
      <div className="mt-2">{children}</div>
    </section>
  );

  const [showAllUnused, setShowAllUnused] = useState(false);
  const sel = selected !== null ? g.files[selected] : null;
  const srcLinks = g.src ?? (meta.repo ? { web: `https://github.com/${meta.repo}`, blob: `https://github.com/${meta.repo}/blob/HEAD/`, label: "GitHub", via: null } : null);

  return (
    <div className="mx-auto max-w-[1600px] px-3 sm:px-5 lg:px-8 py-5 lg:py-7">
      {/* title row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="label flex items-center gap-2"><Network size={14} className="text-cyan-2" /> Code map</p>
          <h1 className="mt-2 font-extrabold text-[1.9rem] leading-[1.05] sm:text-5xl tracking-[-0.045em] [overflow-wrap:anywhere]">{meta.title.replace("/", "/\u200b")}</h1>
          <p className="mt-1.5 text-sm text-muted">{g.src?.via ? <>Found through the {g.src.via} · </> : null}{fmt(g.files.length)} files mapped · {fmt(g.edges.length)} imports · {fmt(langTotal)} lines{g.truncated ? " · very large repo, the biggest parts are shown" : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={copy} className="btn btn-ghost btn-sm">{copied ? <Check size={15} className="text-green" /> : <Copy size={15} />} {copied ? "Link copied" : "Copy link"}</button>
          {srcLinks && <a href={srcLinks.web} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={15} /> {srcLinks.label}</a>}
          <a href={`/m/${meta.id}/report`} className="btn btn-sm bg-cyan text-ink hover:bg-[#33c6f5] shadow-[0_10px_20px_-10px_rgba(0,180,240,.8)]"><FileDown size={15} /> Download report</a>
          <Link href="/" className="btn btn-dark btn-sm">Map another</Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4">
        {/* map */}
        <div className="card-hi !rounded-[32px] overflow-hidden flex flex-col min-w-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <nav aria-label="Folder" className="flex items-center gap-1 min-w-0 overflow-x-auto scroll-thin text-sm flex-1">
              {prefix && <button onClick={() => { setPrefix(dirOf(prefix)); setSelected(null); }} aria-label="Up one folder" className="grid place-items-center w-8 h-8 rounded-lg hover:bg-slate-2 shrink-0"><ArrowLeft size={16} /></button>}
              <button onClick={() => { setPrefix(""); setSelected(null); }} className={`font-mono px-2 py-1 rounded-md hover:bg-slate-2 shrink-0 ${!prefix ? "text-text font-semibold" : "text-muted"}`}>{(meta.title.split(" ")[0].split("/").pop() || "project")}</button>
              {crumbs.map((c) => (
                <span key={c.path} className="flex items-center shrink-0"><ChevronRight size={14} className="text-line-2" />
                  <button onClick={() => { setPrefix(c.path); setSelected(null); }} className={`font-mono px-2 py-1 rounded-md hover:bg-slate-2 ${c.path === prefix ? "text-text font-semibold" : "text-muted"}`}>{c.label}</button>
                </span>
              ))}
            </nav>
            {canFlat && (
              <div className="flex rounded-full border border-line bg-slate p-0.5 text-xs font-semibold shrink-0">
                <button onClick={() => setFlat(false)} className={`px-3 py-1.5 rounded-full ${!flat ? "bg-ink text-white" : "text-muted"}`}>Folders</button>
                <button onClick={() => { setFlat(true); setPrefix(""); }} className={`px-3 py-1.5 rounded-full ${flat ? "bg-ink text-white" : "text-muted"}`}>All files</button>
              </div>
            )}
            <div className="relative w-full sm:w-60 shrink-0">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <label htmlFor="find" className="sr-only">Find a file</label>
              <input id="find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a file" className="w-full bg-white border border-line rounded-full pl-9 pr-8 py-2 text-sm font-mono outline-none focus:border-ink" />
              {q && <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><X size={15} /></button>}
              {results.length > 0 && (
                <div className="absolute z-20 right-0 left-0 mt-1.5 card !rounded-2xl p-1 max-h-80 overflow-auto scroll-thin">
                  {results.map(({ i }) => <div key={i} onClick={() => setQ("")}><FileLink i={i} note={`${ins.inDeg[i]} uses`} /></div>)}
                </div>
              )}
            </div>
          </div>
          <div className="relative h-[62vh] min-h-[420px] lg:h-[calc(100vh-260px)] lg:min-h-[560px] dots">
            <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodeClick={onNodeClick} onPaneClick={() => setSelected(null)}
              fitView minZoom={0.08} maxZoom={2} nodesConnectable={false} nodesDraggable={false} elementsSelectable={false} proOptions={{ hideAttribution: true }}>
              <Background color="transparent" />
              <Controls showInteractive={false} position="bottom-right" />
            </ReactFlow>
            <div className="absolute left-3 bottom-3 hidden sm:flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted bg-white/90 border border-line rounded-full px-3.5 py-1.5 max-w-[calc(100%-80px)]">
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-ink" /> folder (tap to open)</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyan" /> core</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-coral" /> unused</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber" /> loop</span>
              <span>arrows point to the file being used</span>
            </div>
            {dense && !selKey && <p className="absolute left-1/2 -translate-x-1/2 top-3 text-xs font-semibold text-white bg-ink rounded-full px-4 py-2 shadow-[0_10px_20px_-10px_rgba(5,8,11,.7)] whitespace-nowrap">Busy folder: tap a file to see its lines</p>}
            {view.hidden > 0 && <p className="absolute right-3 top-3 text-[11px] text-muted bg-white/90 border border-line rounded-full px-3.5 py-1.5">{view.hidden} quieter items hidden · use Find</p>}
          </div>
        </div>

        {/* side panel */}
        <aside className="card !rounded-[28px] flex flex-col min-w-0 lg:max-h-[calc(100vh-170px)] lg:sticky lg:top-20">
          <div className="flex m-2 p-1 gap-1 rounded-full bg-slate border border-line">
            <button onClick={() => setTab("insights")} className={`flex-1 rounded-full py-2 text-sm font-semibold ${tab === "insights" ? "bg-ink text-white shadow" : "text-muted"}`}>Insights</button>
            <button onClick={() => setTab("file")} className={`flex-1 rounded-full py-2 text-sm font-semibold ${tab === "file" ? "bg-ink text-white shadow" : "text-muted"}`}>{sel ? "File" : "File details"}</button>
          </div>
          <div className="overflow-auto scroll-thin p-3 pb-5">
            {tab === "insights" ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[["Files", g.files.length], ["Imports", g.edges.length], ["Lines", langTotal], ["Packages", g.packages.length]].map(([k, v]) => (
                    <div key={k as string} className="rounded-2xl bg-slate border border-line px-4 py-3"><p className="font-extrabold tracking-[-0.03em] text-2xl tnum">{fmt(v as number)}</p><p className="text-xs text-muted">{k}</p></div>
                  ))}
                </div>
                <div className="mt-4 px-1">
                  <div className="flex h-2 rounded-full overflow-hidden bg-slate">{langs.map(([k, v]) => <span key={k} style={{ width: `${(v / langTotal) * 100}%`, background: LANG_COLORS[k] || "#64748b" }} />)}</div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">{langs.map(([k, v]) => <span key={k} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: LANG_COLORS[k] || "#64748b" }} />{k} {Math.round((v / langTotal) * 100)}%</span>)}</div>
                </div>

                <Section Icon={Zap} tone="bg-cyan/10 text-cyan" title="Core files" hint="Used by the most other files. Read these first, and change them carefully.">
                  {ins.core.length ? ins.core.map((i) => <FileLink key={i} i={i} note={`used by ${ins.inDeg[i]}`} />) : <p className="px-1 text-sm text-muted">No file is shared yet.</p>}
                </Section>

                <Section Icon={Trash2} tone="bg-coral/10 text-coral" title="Possibly unused" count={ins.unused.length} hint="Nothing imports these. Entry points, pages, tests and configs are left out, so check before deleting.">
                  {ins.unused.length ? (
                    <>
                      {(showAllUnused ? ins.unused : ins.unused.slice(0, 8)).map((i) => <FileLink key={i} i={i} note={`${fmt(g.files[i].n)} lines`} />)}
                      {ins.unused.length > 8 && <button onClick={() => setShowAllUnused((v) => !v)} className="px-3 py-1.5 text-xs font-semibold text-cyan">{showAllUnused ? "Show fewer" : `Show all ${ins.unused.length}`}</button>}
                    </>
                  ) : <p className="px-1 text-sm text-green flex items-center gap-1.5"><Check size={14} /> Every file is used somewhere.</p>}
                </Section>

                <Section Icon={RefreshCcw} tone="bg-amber/10 text-amber" title="Circular imports" count={ins.cycles.length} hint="Files that import each other in a loop. Loops make code harder to change and can break builds.">
                  {ins.cycles.length ? ins.cycles.slice(0, 6).map((c, k) => (
                    <div key={k} className="mb-2 rounded-2xl border border-amber/30 bg-amber/[.06] p-1">
                      <p className="px-3 pt-1.5 text-[11px] font-semibold text-amber">Loop of {c.length} files</p>
                      {c.slice(0, 5).map((i) => <FileLink key={i} i={i} />)}
                      {c.length > 5 && <p className="px-3 pb-1.5 text-[11px] text-muted">and {c.length - 5} more</p>}
                    </div>
                  )) : <p className="px-1 text-sm text-green flex items-center gap-1.5"><Check size={14} /> No loops found.</p>}
                </Section>

                <Section Icon={Layers} tone="bg-white/5 text-soft" title="Biggest files" hint="Long files are often doing too many jobs.">
                  {ins.biggest.slice(0, 6).map((i) => <FileLink key={i} i={i} note={`${fmt(g.files[i].n)} lines`} />)}
                </Section>

                {g.broken.length > 0 && (
                  <Section Icon={AlertTriangle} tone="bg-coral/10 text-coral" title="Broken imports" count={g.broken.length} hint="Imports that point at a file we couldn't find. Some may be generated at build time.">
                    {g.broken.slice(0, 8).map(([i, s], k) => (
                      <button key={k} onClick={() => focusFile(i)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-2">
                        <p className="font-mono text-[12px] truncate">{g.files[i]?.p}</p><p className="font-mono text-[11px] text-coral truncate">→ {s}</p>
                      </button>
                    ))}
                  </Section>
                )}

                {g.packages.length > 0 && (
                  <Section Icon={Package} tone="bg-blue/10 text-blue" title="Outside packages" count={g.packages.length} hint="Libraries the code imports, and how many files use each.">
                    <div className="flex flex-wrap gap-1.5 px-1">{g.packages.slice(0, 18).map(([p, n]) => <span key={p} className="chip !text-[11.5px] !py-1">{p}<span className="text-muted">{n}</span></span>)}</div>
                  </Section>
                )}
              </>
            ) : sel && selected !== null ? (
              <div className="rise">
                <p className="font-mono text-[11px] text-muted break-all">{dirOf(sel.p) || "(root)"}</p>
                <h2 className="font-mono font-bold text-lg break-all mt-0.5">{sel.p.split("/").pop()}</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="chip !py-1">{fmt(sel.n)} lines</span>
                  {ins.core.includes(selected) && <span className="chip !py-1 !border-cyan/40 !text-cyan"><Zap size={12} /> core file</span>}
                  {ins.unused.includes(selected) && <span className="chip !py-1 !border-coral/40 !text-coral"><Trash2 size={12} /> not imported</span>}
                  {ins.inCycle.has(selected) && <span className="chip !py-1 !border-amber/40 !text-amber"><RefreshCcw size={12} /> in a loop</span>}
                </div>
                {srcLinks && <a href={srcLinks.blob + sel.p} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-2 hover:underline"><ExternalLink size={14} /> Open the code on {srcLinks.label}</a>}
                <Section Icon={ArrowLeft} tone="bg-cyan/10 text-cyan" title="Used by" count={ins.usedBy[selected].length} hint="Files that import this one. If you change it, check these.">
                  {ins.usedBy[selected].length ? ins.usedBy[selected].slice(0, 40).map((i) => <FileLink key={i} i={i} />) : <p className="px-1 text-sm text-muted">Nothing imports this file.</p>}
                </Section>
                <Section Icon={ChevronRight} tone="bg-white/5 text-soft" title="Uses" count={ins.importsOf[selected].length} hint="Files in this project that this one imports.">
                  {ins.importsOf[selected].length ? ins.importsOf[selected].slice(0, 40).map((i) => <FileLink key={i} i={i} />) : <p className="px-1 text-sm text-muted">It doesn&apos;t import other project files.</p>}
                </Section>
              </div>
            ) : (
              <div className="text-center py-10 px-4">
                <FileCode2 size={28} className="mx-auto text-muted" />
                <p className="mt-3 font-semibold">Tap a file on the map</p>
                <p className="mt-1 text-sm text-muted">You&apos;ll see what it uses and what uses it. Tap a folder to open it.</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function Atlas({ graph, meta }: { graph: Graph; meta: AtlasMeta }) {
  const ins = useMemo(() => insights(graph), [graph]);
  return <ReactFlowProvider><Explorer g={graph} ins={ins} meta={meta} /></ReactFlowProvider>;
}
