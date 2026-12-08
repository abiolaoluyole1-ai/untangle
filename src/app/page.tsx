import { ArrowUpRight, FileArchive, GitBranch, Link2, Network, RefreshCcw, ScanSearch, Trash2, Zap } from "lucide-react";
import Link from "next/link";
import Mapper from "@/components/Mapper";
import { latestPublic } from "@/lib/db";
import { fmt } from "@/lib/insights";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };

type N = { id: string; x: number; y: number; title: string; sub: string; tone?: "sel" | "dead" | "loop" };
const W = 172, H = 52;
const nodes: N[] = [
  { id: "routes", x: 20, y: 40, title: "routes/", sub: "12 files · 1.4k lines" },
  { id: "mw", x: 20, y: 140, title: "middleware/", sub: "8 files · 640 lines" },
  { id: "app", x: 20, y: 240, title: "app.js", sub: "imports 9 · 220 lines" },
  { id: "cli", x: 20, y: 340, title: "cli.js", sub: "imports 3 · 90 lines" },
  { id: "view", x: 366, y: 40, title: "view.js", sub: "used by 4 files" },
  { id: "utils", x: 366, y: 160, title: "utils.js", sub: "used by 31 files", tone: "sel" },
  { id: "router", x: 366, y: 260, title: "router.js", sub: "in a loop with app.js", tone: "loop" },
  { id: "old", x: 366, y: 360, title: "old-router.js", sub: "not imported anywhere", tone: "dead" },
];
const links: [string, string, boolean?][] = [["routes", "utils", true], ["mw", "utils", true], ["app", "utils", true], ["routes", "view"], ["app", "router"], ["cli", "router"], ["cli", "utils", true]];
const at = (id: string) => nodes.find((n) => n.id === id)!;
const curve = (a: N, b: N) => { const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, m = (x1 + x2) / 2; return `M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`; };

function HeroMap() {
  return (
    <div className="relative card-hi dots p-3 sm:p-4">
      <svg viewBox="0 0 560 420" className="w-full h-auto" role="img" aria-label="Example map: utils.js is used by most folders, old-router.js is not used anywhere">
        <defs>
          <filter id="sh" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#000" floodOpacity=".7" /></filter>
          <filter id="gl" x="-30%" y="-60%" width="160%" height="220%"><feDropShadow dx="0" dy="0" stdDeviation="7" floodColor="#22d3ee" floodOpacity=".45" /></filter>
        </defs>
        {links.map(([a, b, hot]) => <path key={a + b} d={curve(at(a), at(b))} fill="none" stroke={hot ? "#22d3ee" : "#33435a"} strokeWidth={hot ? 2.2 : 1.6} opacity={hot ? 0.9 : 1} />)}
        {nodes.map((n) => {
          const stroke = n.tone === "sel" ? "#22d3ee" : n.tone === "dead" ? "rgba(251,113,133,.7)" : n.tone === "loop" ? "rgba(251,191,36,.7)" : "#2a3748";
          const dot = n.tone === "sel" ? "#22d3ee" : n.tone === "dead" ? "#fb7185" : n.tone === "loop" ? "#fbbf24" : null;
          return (
            <g key={n.id} filter={n.tone === "sel" ? "url(#gl)" : "url(#sh)"}>
              <rect x={n.x} y={n.y} width={W} height={H} rx="11" fill="#151c26" stroke={stroke} strokeWidth={n.tone === "sel" ? 1.8 : 1.2} />
              {dot && <circle cx={n.x + 15} cy={n.y + 19} r="3.5" fill={dot} />}
              <text x={n.x + (dot ? 25 : 13)} y={n.y + 23} fill="#eef3f8" fontSize="13" fontWeight="600" fontFamily="JetBrains Mono Variable, monospace">{n.title}</text>
              <text x={n.x + 13} y={n.y + 41} fill="#8494a8" fontSize="11.5" fontFamily="Inter Variable, sans-serif">{n.sub}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const FEATURES = [
  { Icon: Zap, tone: "text-cyan bg-cyan/10", title: "Core files", body: "The files everything else leans on. Change these carefully, and read them first when you join a project." },
  { Icon: Trash2, tone: "text-coral bg-coral/10", title: "Dead code", body: "Files that nothing imports, so you can review them and delete what's no longer used." },
  { Icon: RefreshCcw, tone: "text-amber bg-amber/10", title: "Circular imports", body: "Files that depend on each other in a loop, a common cause of slow builds and strange bugs." },
  { Icon: ScanSearch, tone: "text-soft bg-white/5", title: "Broken imports", body: "Imports that point at a file that doesn't exist, plus every outside package the project uses." },
];

const STEPS = [
  { Icon: GitBranch, title: "Paste a link or drop a zip", body: "Any public GitHub repo, or a zip of your own project. Zips are read in your browser and never uploaded." },
  { Icon: Network, title: "We trace every import", body: "RepoAtlas reads each JavaScript, TypeScript and Python file and follows its import lines, including path aliases and monorepo packages." },
  { Icon: Link2, title: "Explore and share", body: "Zoom through folders, tap any file to see what it uses and what uses it, then send the link to your team." },
];

export default async function Home() {
  const recent = await latestPublic(6).catch(() => []);
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="glow w-[900px] h-[700px] -top-60 right-[-200px]" />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-14 items-center">
          <div className="rise">
            <span className="inline-flex items-center gap-2 font-mono text-[13px] text-cyan border border-cyan/35 bg-cyan/[.08] rounded-full px-3 py-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyan" />Free · no sign-up · no AI guesswork</span>
            <h1 className="h-display text-[2.7rem] sm:text-6xl lg:text-[4.3rem] mt-6">See how any codebase <span className="grad">fits together.</span></h1>
            <p className="mt-5 text-lg lg:text-xl text-soft leading-relaxed max-w-xl">Paste a GitHub link or drop a zip. RepoAtlas maps every file and import in seconds, then shows the files everything depends on, dead code and circular imports.</p>
            <div className="mt-8 max-w-xl"><Mapper /></div>
          </div>
          <div className="rise [animation-delay:.1s]"><HeroMap /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map(({ Icon, tone, title, body }) => (
            <div key={title} className="card p-6">
              <span className={`grid place-items-center w-10 h-10 rounded-xl ${tone}`}><Icon size={19} /></span>
              <h3 className="font-display font-bold text-lg mt-4">{title}</h3>
              <p className="mt-2 text-[15px] text-muted leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-5 lg:px-8 pt-24 scroll-mt-20">
        <p className="eyebrow">How it works</p>
        <h2 className="h-display text-3xl sm:text-5xl mt-3 max-w-2xl">From a link to a map in three steps</h2>
        <ol className="mt-10 grid md:grid-cols-3 gap-4">
          {STEPS.map(({ Icon, title, body }, i) => (
            <li key={title} className="card p-6 relative overflow-hidden">
              <span className="absolute right-5 top-3 font-display font-bold text-6xl text-white/[.04]">{i + 1}</span>
              <Icon size={22} className="text-cyan" />
              <h3 className="font-display font-bold text-xl mt-4">{title}</h3>
              <p className="mt-2 text-muted leading-relaxed">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-sm text-muted flex items-start gap-2"><FileArchive size={16} className="shrink-0 mt-0.5" /> Maps JavaScript, TypeScript (including React, Vue and Svelte) and Python. Other languages are counted in the stats.</p>
      </section>

      <section id="examples" className="mx-auto max-w-7xl px-5 lg:px-8 pt-24 scroll-mt-20">
        <p className="eyebrow">Recently mapped</p>
        <h2 className="h-display text-3xl sm:text-5xl mt-3">See a map without waiting</h2>
        {recent.length ? (
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recent.map((m) => (
              <Link key={m.id} href={`/m/${m.id}`} className="card p-5 group hover:border-cyan/50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-mono font-semibold text-[15px] break-all">{m.title}</p>
                  <ArrowUpRight size={18} className="text-muted group-hover:text-cyan shrink-0" />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[["files", m.stats.files], ["imports", m.stats.edges], ["lines", m.stats.lines]].map(([k, v]) => (
                    <div key={k as string} className="rounded-xl bg-slate border border-line py-2.5"><p className="font-display font-bold text-xl tnum">{fmt(v as number)}</p><p className="text-[11px] text-muted">{k}</p></div>
                  ))}
                </div>
                {m.stats.top && <p className="mt-3 text-xs text-muted truncate">Core file: <span className="font-mono text-soft">{m.stats.top}</span></p>}
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-muted">Tap one of the examples at the top to make the first map.</p>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8 pt-24">
        <div className="card-hi relative overflow-hidden p-8 sm:p-12" style={{ background: "linear-gradient(135deg,#0c1117 0%,#0b2530 55%,#0e3a4a 100%)" }}>
          <div className="glow w-[600px] h-[400px] -right-40 -top-40" />
          <h2 className="relative h-display text-3xl sm:text-5xl max-w-xl">Joining a new codebase on Monday?</h2>
          <p className="relative mt-3 text-soft max-w-xl">Map it first. Five minutes with the map saves a day of clicking through folders.</p>
          <div className="relative mt-7 max-w-xl"><Mapper compact /></div>
        </div>
      </section>
    </>
  );
}
