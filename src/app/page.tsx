import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import Mapper from "@/components/Mapper";
import { latestPublic } from "@/lib/db";
import { fmt } from "@/lib/insights";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };

/* ---------- hero illustration: a small map drawn with pills ---------- */
type N = { id: string; x: number; y: number; w: number; title: string; tone?: "ink" | "cyan" | "dead" | "loop" };
const H = 44;
const nodes: N[] = [
  { id: "routes", x: 16, y: 30, w: 150, title: "routes/" },
  { id: "mw", x: 16, y: 118, w: 170, title: "middleware/" },
  { id: "app", x: 16, y: 206, w: 128, title: "app.js", tone: "ink" },
  { id: "cli", x: 16, y: 294, w: 118, title: "cli.js" },
  { id: "view", x: 356, y: 30, w: 132, title: "view.js" },
  { id: "utils", x: 340, y: 130, w: 148, title: "utils.js", tone: "cyan" },
  { id: "router", x: 330, y: 224, w: 158, title: "router.js", tone: "loop" },
  { id: "old", x: 312, y: 318, w: 176, title: "old-router.js", tone: "dead" },
];
const links: [string, string, boolean?][] = [["routes", "utils", true], ["mw", "utils", true], ["app", "utils", true], ["routes", "view"], ["app", "router"], ["cli", "router"], ["cli", "utils", true]];
const at = (id: string) => nodes.find((n) => n.id === id)!;
const curve = (a: N, b: N) => { const x1 = a.x + a.w, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, m = (x1 + x2) / 2; return `M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`; };

function HeroMap() {
  return (
    <div className="relative rounded-[36px] bg-white border border-line shadow-[0_50px_80px_-40px_rgba(14,26,36,.5)] p-4 sm:p-6">
      <div className="absolute inset-3 rounded-[28px] dots opacity-70" />
      <svg viewBox="0 0 504 370" className="relative w-full h-auto" role="img" aria-label="Example map: utils.js is used by most of the project, old-router.js is not used anywhere">
        <defs>
          <filter id="sh" x="-20%" y="-40%" width="140%" height="200%"><feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#0e1a24" floodOpacity=".18" /></filter>
        </defs>
        {links.map(([a, b, hot]) => <path key={a + b} d={curve(at(a), at(b))} fill="none" stroke={hot ? "#00b4f0" : "#c4d4de"} strokeWidth={hot ? 2.4 : 1.8} />)}
        {nodes.map((n) => {
          const fill = n.tone === "ink" ? "#05080b" : n.tone === "cyan" ? "#00b4f0" : "#ffffff";
          const text = n.tone === "ink" ? "#ffffff" : "#05080b";
          const stroke = n.tone === "dead" ? "#e5484d" : n.tone === "loop" ? "#d98a00" : n.tone ? "none" : "#dde8ee";
          const dot = n.tone === "dead" || n.tone === "loop";
          return (
            <g key={n.id} filter="url(#sh)">
              <rect x={n.x} y={n.y} width={n.w} height={H} rx={H / 2} fill={fill} stroke={stroke} strokeWidth="1.5" />
              {dot && <circle cx={n.x + 20} cy={n.y + H / 2} r="4" fill={n.tone === "dead" ? "#e5484d" : "#d98a00"} />}
              <text x={n.x + (dot ? 32 : 20)} y={n.y + 27} fill={text} fontSize="14" fontWeight="600" fontFamily="JetBrains Mono Variable, monospace">{n.title}</text>
            </g>
          );
        })}
      </svg>
      <div className="relative mt-2 flex flex-wrap gap-x-4 gap-y-2 px-1">
        <span className="label !text-[10.5px] flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-cyan" />used by most</span>
        <span className="label !text-[10.5px] flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber" />in a loop</span>
        <span className="label !text-[10.5px] flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-coral" />unused</span>
      </div>
    </div>
  );
}

/* ---------- what you get: stacked pills, like the brand palette ---------- */
const BANDS = [
  { name: "Core files", tag: "Used by the most", body: "The files everything else leans on. Read these first, change them carefully.", cls: "bg-[linear-gradient(120deg,#151c22_0%,#05080b_70%)] text-white", sub: "text-white/60" },
  { name: "Dead code", tag: "Nothing imports it", body: "Files no other file uses, so you can review them and clear them out.", cls: "bg-[linear-gradient(120deg,#1e3445_0%,#0e1a24_55%,#070d12_100%)] text-white", sub: "text-white/60" },
  { name: "Import loops", tag: "Files in a circle", body: "Files that import each other round in a loop, a common cause of strange bugs.", cls: "bg-[linear-gradient(120deg,#4fd4ff_0%,#00b4f0_45%,#0093c8_100%)] text-ink", sub: "text-ink/70" },
  { name: "Share a link", tag: "One link per map", body: "Every map gets its own link with a preview image, ready to send to your team.", cls: "bg-[linear-gradient(120deg,#ffffff_0%,#ffffff_55%,#e8f2f7_100%)] text-ink border border-line", sub: "text-muted" },
];

const STEPS = [
  { n: "01", title: "Paste or drop", body: "A public GitHub, GitLab or Bitbucket link, a package name from npm or PyPI (like express or flask), or a zip of your own project. Zips are read on your device and never uploaded." },
  { n: "02", title: "We follow the imports", body: "Every JavaScript, TypeScript and Python file is read, and each import line becomes a line on the map. Path aliases and monorepos included." },
  { n: "03", title: "Explore and share", body: "Open folders, tap a file to see what it uses and what uses it, then send the link to your team." },
];

export default async function Home() {
  const recent = await latestPublic(6).catch(() => []);
  return (
    <>
      <section className="mx-auto max-w-7xl px-5 lg:px-8 pt-10 lg:pt-14">
        <div className="flex items-center justify-between label"><span>Untangle · code maps</span><span className="text-cyan-2">+ free, no sign-up</span></div>
        <div className="mt-8 lg:mt-12 grid lg:grid-cols-[1.08fr_1fr] gap-12 lg:gap-16 items-center">
          <div className="rise">
            <h1 className="h-display text-[3.4rem] sm:text-7xl lg:text-[6rem]">see how your code connects<span className="sq" /></h1>
            <p className="mt-6 text-lg lg:text-xl text-soft leading-relaxed max-w-xl">Paste a GitHub, GitLab or Bitbucket link, type a package name, or drop a zip. Untangle draws a map of every file and import in seconds, then points out the files everything depends on, dead code and import loops.</p>
            <div className="mt-9 max-w-xl"><Mapper /></div>
          </div>
          <div className="rise [animation-delay:.08s]"><HeroMap /></div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-5xl px-5 lg:px-8 pt-28 scroll-mt-28">
        <p className="label">What the map shows you</p>
        <h2 className="h-display text-5xl sm:text-6xl mt-4">four things, at a glance<span className="sq" /></h2>
        <ol className="mt-12">
          {BANDS.map((b, i) => (
            <li key={b.name} className={`relative ${i ? "-mt-8 sm:-mt-10" : ""} rounded-[56px] sm:rounded-[999px] ${b.cls} shadow-[0_30px_50px_-28px_rgba(5,8,11,.65)] px-8 sm:px-14 pt-9 pb-16 sm:pt-11 sm:pb-20`} style={{ zIndex: i + 1 }}>
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.045em]">{b.name}</h3>
                <span className={`hidden sm:inline label !text-[10.5px] text-right shrink-0 mt-2 ${b.sub}`}>{b.tag}</span>
              </div>
              <p className={`mt-2 max-w-md text-[15px] sm:text-base ${b.sub}`}>{b.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="report" className="mx-auto max-w-7xl px-5 lg:px-8 pt-28 scroll-mt-28">
        <div className="grid lg:grid-cols-[1fr_1.05fr] gap-10 lg:gap-14 items-center">
          <div>
            <p className="label">The Untangle report</p>
            <h2 className="h-display text-5xl sm:text-6xl mt-4">a health check you can hand to anyone<span className="sq" /></h2>
            <p className="mt-5 text-lg text-soft leading-relaxed max-w-xl">Every map comes with a PDF report written in plain words: a health score, what to fix first and why, the core files, dead code and import loops. Useful for handing a project over, hiring a developer, or checking code before you buy or take it on.</p>
            <ul className="mt-6 space-y-2.5 text-soft">
              {["Works on private code too: drop a zip, it's read on your device", "No AI guesswork: the same code always gets the same result", "One tap from any map: Download report"].map((t) => (
                <li key={t} className="flex gap-3"><span className="mt-2 w-2 h-2 rounded-full bg-cyan shrink-0" />{t}</li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a PDF download, not a page */}
              <a href="/m/c6HDyxCOLv/report" download className="btn btn-dark">Download a sample report</a>
              <Link href="/m/c6HDyxCOLv" className="btn btn-ghost">See its map</Link>
            </div>
          </div>
          <div className="relative">
            <div className="rounded-[36px] bg-white border border-line shadow-[0_50px_80px_-40px_rgba(14,26,36,.5)] overflow-hidden">
              <div className="bg-ink text-white px-7 pt-7 pb-6 border-b-4 border-cyan">
                <p className="font-extrabold text-xl tracking-[-0.04em]">untangle<span className="sq" /></p>
                <p className="label !text-cyan mt-2">Code health report</p>
              </div>
              <div className="p-7">
                <p className="font-extrabold text-2xl tracking-[-0.04em]">your-project</p><p className="text-sm text-muted mt-1">Example of a report&apos;s first page</p>
                <div className="mt-5 rounded-full bg-depth text-white flex items-center gap-4 p-3 pr-6">
                  <span className="grid place-items-center w-14 h-14 rounded-full bg-cyan text-ink text-2xl font-extrabold">B</span>
                  <div><p className="font-extrabold text-lg leading-tight">82 / 100</p><p className="text-sm text-cyan">Healthy, with a few things worth tidying.</p></div>
                </div>
                <p className="mt-6 font-extrabold">What to fix first<span className="sq" /></p>
                <ol className="mt-3 space-y-2.5 text-sm text-soft">
                  {["Break the import loops", "Split the largest files", "Protect the core files with tests"].map((t, i) => (
                    <li key={t} className="flex items-center gap-3"><span className={`grid place-items-center w-6 h-6 rounded-full text-xs font-bold ${i ? "bg-slate text-ink" : "bg-cyan text-ink"}`}>{i + 1}</span>{t}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-5 lg:px-8 pt-28 scroll-mt-28">
        <div className="h-14 rounded-full bg-[linear-gradient(90deg,#05080b_0%,#0e1a24_35%,#00b4f0_72%,#ffffff_100%)] shadow-[0_24px_40px_-24px_rgba(5,8,11,.6)] grid place-items-center">
          <span className="label !text-white !tracking-[0.5em]">How it works</span>
        </div>
        <ol className="mt-12 grid md:grid-cols-3 gap-10 md:gap-8">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className="font-mono text-sm text-cyan-2">{s.n}</span>
              <h3 className="mt-2 text-2xl lg:text-3xl font-extrabold tracking-[-0.04em]">{s.title}</h3>
              <p className="mt-3 text-soft leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-sm text-muted">Maps JavaScript, TypeScript (React, Vue and Svelte too) and Python. Other languages are counted in the stats. No AI involved: it reads the code itself.</p>
      </section>

      <section id="examples" className="mx-auto max-w-5xl px-5 lg:px-8 pt-28 scroll-mt-28">
        <p className="label">Examples</p>
        <h2 className="h-display text-5xl sm:text-6xl mt-4">recently untangled<span className="sq" /></h2>
        {recent.length ? (
          <ul className="mt-10 space-y-3">
            {recent.map((m) => (
              <li key={m.id}>
                <Link href={`/m/${m.id}`} className="group flex items-center gap-4 rounded-full bg-white border border-line pl-6 pr-2.5 py-2.5 shadow-[0_16px_30px_-22px_rgba(14,26,36,.5)] hover:border-ink transition-colors">
                  <span className="font-mono font-semibold text-[15px] truncate flex-1 min-w-0">{m.title}</span>
                  <span className="hidden sm:flex items-center gap-5 text-sm text-muted tnum">
                    <span><b className="text-ink">{fmt(m.stats.files)}</b> files</span>
                    <span><b className="text-ink">{fmt(m.stats.edges)}</b> imports</span>
                    <span><b className="text-ink">{fmt(m.stats.lines)}</b> lines</span>
                  </span>
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-ink text-white group-hover:bg-cyan group-hover:text-ink transition-colors shrink-0"><ArrowUpRight size={18} /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 text-muted">Tap one of the examples at the top to make the first map.</p>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8 pt-28">
        <div className="rounded-[44px] bg-[linear-gradient(135deg,#0e1a24_0%,#05080b_60%)] text-white px-7 py-12 sm:px-14 sm:py-16 shadow-[0_50px_80px_-40px_rgba(5,8,11,.7)]">
          <p className="label !text-white/60">Joining a new project?</p>
          <h2 className="mt-4 text-4xl sm:text-6xl font-extrabold tracking-[-0.05em] leading-[.95] max-w-2xl">map it before you read it<span className="sq" /></h2>
          <p className="mt-4 text-white/70 max-w-xl">Five minutes with the map saves a day of clicking through folders.</p>
          <div className="mt-8 max-w-xl"><Mapper compact dark /></div>
        </div>
      </section>
    </>
  );
}
