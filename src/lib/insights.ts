import type { Graph, Stats } from "./types";

/** Files that are meant to be started directly or found by a framework, so "nobody imports them" is normal. */
const ENTRY = [
  /(^|\/)(index|main|app|server|cli|setup|manage|wsgi|asgi|conftest|__main__|__init__|vite\.config|webpack\.config)\.[a-z]+$/i,
  /(^|\/)(page|layout|route|loading|error|not-found|template|middleware|instrumentation|default|global-error|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\.[mc]?[jt]sx?$/i,
  /(^|\/)(pages|routes|api|bin|scripts?|examples?|docs?|e2e|tests?|__tests__|__mocks__|spec|specs|benchmarks?|bench|fixtures?|stories|playground|demo|migrations|seeds?|plugins|commands)\//i,
  /\.(test|spec|stories|story|config|conf|setup|bench|e2e)\.[a-z]+$/i,
  /(^|\/)test_[^/]*\.py$/i, /_test\.py$/i,
  /\.(vue|svelte)$/i,
];
export const isEntry = (p: string) => ENTRY.some((r) => r.test(p));
const TESTISH = /(^|\/)(tests?|__tests__|__mocks__|spec|specs|e2e|fixtures?|benchmarks?|examples?)\/|\.(test|spec|stories|bench)\.[a-z]+$|(^|\/)test_[^/]*\.py$/i;

export interface Insights {
  inDeg: number[];
  outDeg: number[];
  importsOf: number[][];
  usedBy: number[][];
  unused: number[];
  cycles: number[][];
  inCycle: Set<number>;
  core: number[];
  biggest: number[];
  busiest: number[];
  lines: number;
}

/** Groups of files that import each other in a loop (Tarjan's algorithm, without recursion). */
function findCycles(n: number, out: number[][]): number[][] {
  const index = new Array(n).fill(-1), low = new Array(n).fill(0), onStack = new Array(n).fill(false);
  const stack: number[] = [];
  const result: number[][] = [];
  let counter = 0;
  for (let s = 0; s < n; s++) {
    if (index[s] !== -1) continue;
    const work: [number, number][] = [[s, 0]];
    while (work.length) {
      const top = work[work.length - 1];
      const [v, i] = top;
      if (i === 0) { index[v] = low[v] = counter++; stack.push(v); onStack[v] = true; }
      if (i < out[v].length) {
        top[1]++;
        const w = out[v][i];
        if (index[w] === -1) work.push([w, 0]);
        else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
        continue;
      }
      work.pop();
      if (work.length) { const parent = work[work.length - 1][0]; low[parent] = Math.min(low[parent], low[v]); }
      if (low[v] === index[v]) {
        const comp: number[] = [];
        let w: number;
        do { w = stack.pop()!; onStack[w] = false; comp.push(w); } while (w !== v);
        if (comp.length > 1) result.push(comp);
      }
    }
  }
  return result.sort((a, b) => b.length - a.length);
}

export function insights(g: Graph): Insights {
  const n = g.files.length;
  const importsOf: number[][] = Array.from({ length: n }, () => []);
  const usedBy: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of g.edges) { importsOf[a].push(b); usedBy[b].push(a); }
  const inDeg = usedBy.map((x) => x.length);
  const outDeg = importsOf.map((x) => x.length);
  const cycles = findCycles(n, importsOf);
  const inCycle = new Set(cycles.flat());
  const all = g.files.map((_, i) => i);
  const unused = all.filter((i) => inDeg[i] === 0 && !isEntry(g.files[i].p));
  const by = (score: (i: number) => number) => all.filter((i) => score(i) > 0).sort((a, b) => score(b) - score(a)).slice(0, 8);
  return {
    inDeg, outDeg, importsOf, usedBy, unused, cycles, inCycle,
    // tests import lots of helpers, so leave them out of "core"
    core: by((i) => (TESTISH.test(g.files[i].p) ? 0 : inDeg[i])),
    biggest: by((i) => g.files[i].n),
    busiest: by((i) => outDeg[i]),
    lines: g.files.reduce((s, f) => s + f.n, 0),
  };
}

export function statsOf(g: Graph): Stats {
  const ins = insights(g);
  const languages = Object.entries(g.languages).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return {
    files: g.files.length,
    lines: Object.values(g.languages).reduce((s, n) => s + n, 0),
    edges: g.edges.length,
    packages: g.packages.length,
    broken: g.broken.length,
    cycles: ins.cycles.length,
    unused: ins.unused.length,
    top: ins.core[0] !== undefined ? g.files[ins.core[0]].p : null,
    languages,
  };
}

export const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));
