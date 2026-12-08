import dagre from "@dagrejs/dagre";
import type { Graph } from "@/lib/types";
import type { Insights } from "@/lib/insights";

export type Kind = "folder" | "file" | "outside";
export interface VNode { id: string; kind: Kind; label: string; path: string; files: number; lines: number; file?: number; tone?: "core" | "dead" | "loop"; degree: number }
export interface VEdge { id: string; source: string; target: string; weight: number; files: [number, number][] }
export interface View { nodes: VNode[]; edges: VEdge[]; hidden: number }

export const NODE_W = 216, NODE_H = 60;
const MAX_NODES = 70;

const segs = (p: string) => p.split("/");

/** Starting folder: skip down through folders that are the only thing at their level (e.g. "src"). */
export function startPrefix(g: Graph): string {
  let prefix = "";
  for (let guard = 0; guard < 6; guard++) {
    const kids = new Map<string, number>();
    let total = 0;
    for (const f of g.files) {
      if (prefix && !f.p.startsWith(prefix + "/")) continue;
      total++;
      const rest = prefix ? f.p.slice(prefix.length + 1) : f.p;
      if (rest.includes("/")) { const k = rest.split("/")[0]; kids.set(k, (kids.get(k) || 0) + 1); }
    }
    // go into a folder when it holds nearly everything (e.g. "src" next to a few config files)
    const [best, n] = [...kids.entries()].sort((a, b) => b[1] - a[1])[0] || ["", 0];
    if (best && n >= total * 0.85 && n >= 8) prefix = prefix ? `${prefix}/${best}` : best;
    else break;
  }
  return prefix;
}

/** What one file looks like from the current folder: itself, the sub-folder it's in, or something outside. */
function keyOf(path: string, prefix: string): { key: string; kind: Kind } {
  if (!prefix || path.startsWith(prefix + "/")) {
    const rest = prefix ? path.slice(prefix.length + 1) : path;
    if (rest.includes("/")) return { key: (prefix ? prefix + "/" : "") + rest.split("/")[0], kind: "folder" };
    return { key: path, kind: "file" };
  }
  const s = segs(path);
  const depth = prefix ? segs(prefix).length : 0;
  const cut = Math.min(depth, s.length - 1);
  if (cut <= 0) return { key: path, kind: "outside" };
  return { key: s.slice(0, cut).join("/"), kind: "outside" };
}

export function buildView(g: Graph, ins: Insights, prefix: string, flat: boolean): View {
  const nodes = new Map<string, VNode>();
  const fileKey: string[] = new Array(g.files.length);
  g.files.forEach((f, i) => {
    const { key, kind } = flat ? { key: f.p, kind: "file" as Kind } : keyOf(f.p, prefix);
    fileKey[i] = key;
    const inside = flat || kind !== "outside";
    if (!inside) return; // outside nodes are only added when something connects to them
    let n = nodes.get(key);
    if (!n) {
      n = { id: key, kind, label: kind === "file" ? f.p.split("/").pop()! : key.split("/").pop()! + "/", path: key, files: 0, lines: 0, degree: 0 };
      if (kind === "file") n.file = i;
      nodes.set(key, n);
    }
    n.files++; n.lines += f.n;
  });

  const edgeMap = new Map<string, VEdge>();
  g.edges.forEach(([a, b]) => {
    const ka = fileKey[a], kb = fileKey[b];
    if (ka === kb) return;
    const ia = nodes.has(ka), ib = nodes.has(kb);
    if (!ia && !ib) return;
    for (const [k, i] of [[ka, a], [kb, b]] as const) {
      if (!nodes.has(k)) {
        const p = g.files[i].p;
        const isFile = k === p;
        nodes.set(k, { id: k, kind: "outside", label: isFile ? p.split("/").pop()! : k + "/", path: k, files: 0, lines: 0, degree: 0, file: isFile ? i : undefined });
      }
    }
    const id = `${ka}→${kb}`;
    let e = edgeMap.get(id);
    if (!e) { e = { id, source: ka, target: kb, weight: 0, files: [] }; edgeMap.set(id, e); }
    e.weight++;
    if (e.files.length < 40) e.files.push([a, b]);
  });
  for (const e of edgeMap.values()) { nodes.get(e.source)!.degree += e.weight; nodes.get(e.target)!.degree += e.weight; }

  // tones for single files
  for (const n of nodes.values()) {
    if (n.file === undefined) continue;
    if (ins.inCycle.has(n.file)) n.tone = "loop";
    else if (ins.unused.includes(n.file)) n.tone = "dead";
    else if (ins.core.slice(0, 5).includes(n.file)) n.tone = "core";
  }

  let list = [...nodes.values()];
  let hidden = 0;
  if (list.length > MAX_NODES) {
    const keep = new Set(list.sort((a, b) => b.degree - a.degree || b.lines - a.lines).slice(0, MAX_NODES).map((n) => n.id));
    hidden = list.length - keep.size;
    list = list.filter((n) => keep.has(n.id));
  }
  const ids = new Set(list.map((n) => n.id));
  const edges = [...edgeMap.values()].filter((e) => ids.has(e.source) && ids.has(e.target));
  return { nodes: list, edges, hidden };
}

/** Left-to-right layout: files that use others on the left, the files they use on the right. */
/** Many lines between few boxes turns into a hairball, so those views use a tidy grid instead. */
export const isDense = (view: View) => view.nodes.length > 8 && view.edges.length > view.nodes.length * 2.2;

export function layout(view: View, vertical = false): Map<string, { x: number; y: number }> {
  if (isDense(view)) {
    // busiest boxes first, in rows
    const order = [...view.nodes].sort((a, b) => b.degree - a.degree || a.label.localeCompare(b.label));
    const cols = vertical ? 2 : Math.max(3, Math.min(5, Math.ceil(Math.sqrt(order.length * 1.2))));
    const pos = new Map<string, { x: number; y: number }>();
    order.forEach((n, i) => pos.set(n.id, { x: (i % cols) * (NODE_W + 28), y: Math.floor(i / cols) * (NODE_H + 34) }));
    return pos;
  }
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: vertical ? "TB" : "LR", nodesep: vertical ? 14 : 16, ranksep: vertical ? 60 : 90, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  view.nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  view.edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);
  const pos = new Map<string, { x: number; y: number }>();
  // nodes with no lines at all go in a tidy grid underneath instead of one long column
  const loose = view.nodes.filter((n) => !view.edges.some((e) => e.source === n.id || e.target === n.id));
  const tied = view.nodes.filter((n) => !loose.includes(n));
  let maxY = 0, minX = Infinity;
  for (const n of tied) { const p = g.node(n.id); pos.set(n.id, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 }); maxY = Math.max(maxY, p.y + NODE_H / 2); minX = Math.min(minX, p.x - NODE_W / 2); }
  if (!tied.length) { minX = 20; maxY = 0; }
  const cols = vertical ? 2 : Math.max(3, Math.min(6, Math.ceil(Math.sqrt(loose.length * 2))));
  loose.forEach((n, i) => pos.set(n.id, { x: minX + (i % cols) * (NODE_W + 16), y: maxY + 60 + Math.floor(i / cols) * (NODE_H + 16) }));
  return pos;
}
