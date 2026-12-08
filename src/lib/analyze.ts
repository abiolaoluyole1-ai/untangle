import { MAP_EXT } from "./collect";
import type { Graph, Lang, MapFile, SourceFile } from "./types";

/**
 * Turns a repo's files into a dependency map with plain code, no AI:
 * every code file lists what it uses in its import lines, so we read those
 * lines, work out which file each one points to, and draw a line between them.
 */

const JS_EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts", ".vue", ".svelte"];
const ASSET = /\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|ico|json|md|mdx|txt|html|wasm|woff2?|ttf|mp3|mp4|glsl|graphql|gql|ya?ml)(\?.*)?$/i;
const NODE_BUILTINS = new Set(["assert", "buffer", "child_process", "cluster", "crypto", "dgram", "dns", "events", "fs", "http", "http2", "https", "module", "net", "os", "path", "perf_hooks", "process", "querystring", "readline", "stream", "string_decoder", "timers", "tls", "tty", "url", "util", "v8", "vm", "worker_threads", "zlib", "async_hooks", "inspector", "constants"]);
const PY_STDLIB = new Set("__future__ abc argparse array ast asyncio base64 bisect builtins calendar cmath codecs collections concurrent configparser contextlib contextvars copy csv ctypes dataclasses datetime decimal difflib dis email enum errno fnmatch fractions functools gc getpass gettext glob gzip hashlib heapq hmac html http importlib inspect io ipaddress itertools json keyword locale logging lzma math mimetypes multiprocessing numbers operator os pathlib pickle pkgutil platform pprint queue random re secrets select shlex shutil signal site socket sqlite3 ssl stat statistics string struct subprocess sys sysconfig tarfile tempfile textwrap threading time timeit tokenize traceback types typing unicodedata unittest urllib uuid warnings weakref xml zipfile zoneinfo typing_extensions".split(" "));

function langOf(path: string): Lang | null {
  const m = path.toLowerCase().match(/\.([a-z]+)$/);
  if (!m) return null;
  const e = m[1];
  if (e === "py") return "py";
  if (e === "vue" || e === "svelte") return e;
  if (e === "tsx") return "tsx";
  if (e === "jsx") return "jsx";
  if (e === "ts" || e === "mts" || e === "cts") return "ts";
  if (e === "js" || e === "mjs" || e === "cjs") return "js";
  return null;
}

const LANG_NAMES: Record<string, string> = {
  ts: "TypeScript", tsx: "TypeScript", mts: "TypeScript", cts: "TypeScript", js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript",
  vue: "Vue", svelte: "Svelte", py: "Python", go: "Go", rs: "Rust", java: "Java", kt: "Kotlin", kts: "Kotlin", rb: "Ruby", php: "PHP", cs: "C#",
  c: "C", h: "C", cc: "C++", cpp: "C++", hpp: "C++", swift: "Swift", dart: "Dart", scala: "Scala", css: "CSS", scss: "CSS", sass: "CSS", less: "CSS",
  html: "HTML", sql: "SQL", sh: "Shell", lua: "Lua", ex: "Elixir", exs: "Elixir", r: "R",
};

const lineCount = (t: string) => { if (!t) return 0; let n = 1; for (let i = 0; i < t.length; i++) if (t.charCodeAt(i) === 10) n++; return t.endsWith("\n") ? n - 1 : n; };
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

function normalize(path: string): string | null {
  const out: string[] = [];
  for (const seg of path.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") { if (!out.length) return null; out.pop(); } else out.push(seg);
  }
  return out.join("/");
}

/** Reads tsconfig/jsconfig without choking on comments or trailing commas. */
function looseJson(text: string): Record<string, unknown> | null {
  try {
    const noComments = text.replace(/("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, str) => (str ? str : ""));
    return JSON.parse(noComments.replace(/,(\s*[}\]])/g, "$1"));
  } catch { return null; }
}

// ---------- JavaScript / TypeScript ----------
const JS_IMPORT = /(?:^|[;\n}])\s*import\s+(?:type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"'\n]+)["']/g;
const JS_EXPORT_FROM = /(?:^|[;\n}])\s*export\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s+["']([^"'\n]+)["']/g;
const JS_CALL = /\b(?:require|import)\s*\(\s*["']([^"'\n]+)["']\s*\)/g;

function jsSpecs(text: string): string[] {
  const out = new Set<string>();
  for (const re of [JS_IMPORT, JS_EXPORT_FROM, JS_CALL]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) out.add(m[1].trim());
  }
  return [...out];
}

interface Alias { dir: string; base: string; paths: [string, string[]][] }

// ---------- Python ----------
const PY_IMPORT = /^[ \t]*import[ \t]+([^\n#;]+)/gm;
const PY_FROM = /^[ \t]*from[ \t]+(\.*[\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n#;]+)/gm;

export function analyze(input: SourceFile[], truncated = false): Graph {
  const languages: Record<string, number> = {};
  const code: { path: string; text: string; lang: Lang }[] = [];
  const configs: SourceFile[] = [];
  for (const f of input) {
    const name = f.path.split("/").pop()!;
    if (/^(tsconfig[^/]*|jsconfig|package)\.json$/i.test(name)) { configs.push(f); continue; }
    const ext = name.toLowerCase().split(".").pop()!;
    const label = LANG_NAMES[ext];
    if (label) languages[label] = (languages[label] || 0) + lineCount(f.text);
    const lang = MAP_EXT.test(name) ? langOf(name) : null;
    if (lang) code.push({ path: f.path, text: f.text, lang });
  }
  code.sort((a, b) => a.path.localeCompare(b.path));
  const files: MapFile[] = code.map((c) => ({ p: c.path, l: c.lang, n: lineCount(c.text) }));
  const index = new Map(files.map((f, i) => [f.p, i]));

  // path aliases (tsconfig "paths"), and workspace packages in monorepos
  const aliases: Alias[] = [];
  const workspaces = new Map<string, { dir: string; entry: string[] }>();
  for (const c of configs) {
    const json = looseJson(c.text);
    if (!json) continue;
    const dir = dirOf(c.path);
    if (/package\.json$/i.test(c.path)) {
      if (typeof json.name === "string" && dir) {
        const entry = ["source", "module", "main", "types"].map((k) => json[k]).filter((v): v is string => typeof v === "string");
        workspaces.set(json.name, { dir, entry });
      }
      continue;
    }
    const opts = (json.compilerOptions || {}) as { baseUrl?: string; paths?: Record<string, string[]> };
    const base = normalize([dir, opts.baseUrl || "."].filter(Boolean).join("/")) ?? dir;
    aliases.push({ dir, base, paths: Object.entries(opts.paths || {}) });
  }
  aliases.sort((a, b) => b.dir.length - a.dir.length);

  const tryJs = (p: string | null): number | undefined => {
    if (p == null) return;
    const cands = [p, ...JS_EXTS.map((e) => p + e), ...JS_EXTS.map((e) => `${p}/index${e}`)];
    const swap = p.match(/^(.*)\.(m?js|cjs|jsx)$/);
    if (swap) cands.push(...[".ts", ".tsx", ".mts", ".cts"].map((e) => swap[1] + e));
    for (const c of cands) { const i = index.get(c.replace(/^\//, "")); if (i !== undefined) return i; }
  };

  const edges = new Set<string>();
  const edgeList: [number, number][] = [];
  const broken: [number, string][] = [];
  const pkgUse = new Map<string, Set<number>>();
  const addEdge = (a: number, b: number) => { if (a === b) return; const k = a * 100000 + b; if (!edges.has(String(k))) { edges.add(String(k)); edgeList.push([a, b]); } };
  const countPkg = (name: string, from: number) => { if (!name) return; if (!pkgUse.has(name)) pkgUse.set(name, new Set()); pkgUse.get(name)!.add(from); };

  // ----- Python module names -----
  const pyDirsWithInit = new Set(files.filter((f) => f.l === "py" && /(^|\/)__init__\.py$/.test(f.p)).map((f) => dirOf(f.p)));
  const pyModules = new Map<string, number>();
  for (const [i, f] of files.entries()) {
    if (f.l !== "py") continue;
    const noExt = f.p.replace(/\.py$/, "").replace(/\/__init__$/, "").replace(/^__init__$/, "");
    const parts = noExt.split("/").filter(Boolean);
    // full path name (namespace packages, repo-root imports)
    for (let s = 0; s < parts.length; s++) {
      const name = parts.slice(s).join(".");
      // only register a shorter name if the folder it starts from is a package root (its parent has no __init__.py)
      const startDir = parts.slice(0, s).join("/");
      if (s === 0 || !pyDirsWithInit.has(startDir) || ["src", "lib", "app"].includes(parts[s - 1])) {
        if (name && !pyModules.has(name)) pyModules.set(name, i);
      }
    }
  }

  for (const [i, f] of code.entries()) {
    if (f.lang === "py") {
      const pkgDir = dirOf(f.path).split("/").filter(Boolean);
      const isInit = /(^|\/)__init__\.py$/.test(f.path);
      const resolveAbs = (mod: string): number | undefined => {
        const segs = mod.split(".");
        for (let k = segs.length; k > 0; k--) { const hit = pyModules.get(segs.slice(0, k).join(".")); if (hit !== undefined) return hit; }
      };
      PY_IMPORT.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = PY_IMPORT.exec(f.text))) {
        for (const part of m[1].split(",")) {
          const mod = part.trim().split(/\s+as\s+/)[0].trim();
          if (!/^[\w.]+$/.test(mod)) continue;
          const hit = resolveAbs(mod);
          if (hit !== undefined) addEdge(i, hit);
          else if (!PY_STDLIB.has(mod.split(".")[0])) countPkg(mod.split(".")[0], i);
        }
      }
      PY_FROM.lastIndex = 0;
      while ((m = PY_FROM.exec(f.text))) {
        const mod = m[1];
        const names = m[2].replace(/[()\\]/g, " ").split(",").map((s) => s.trim().split(/\s+as\s+/)[0].trim()).filter((s) => /^\w+$/.test(s));
        const dots = mod.match(/^\.*/)![0].length;
        if (dots) {
          const base = pkgDir.slice(0, Math.max(0, pkgDir.length - (dots - 1) - (isInit ? 0 : 0)));
          if (dots - 1 > pkgDir.length) { broken.push([i, mod]); continue; }
          const rest = mod.slice(dots).split(".").filter(Boolean);
          const target = [...base, ...rest];
          let any = false;
          for (const n of names) {
            const sub = index.get([...target, n].join("/") + ".py") ?? index.get([...target, n, "__init__.py"].join("/"));
            if (sub !== undefined) { addEdge(i, sub); any = true; }
          }
          if (!any) {
            const hit = target.length ? (index.get(target.join("/") + ".py") ?? index.get([...target, "__init__.py"].join("/"))) : index.get([...base, "__init__.py"].join("/"));
            if (hit !== undefined) addEdge(i, hit);
            else if (rest.length) broken.push([i, mod]);
          }
        } else {
          let any = false;
          for (const n of names) { const sub = pyModules.get(`${mod}.${n}`); if (sub !== undefined) { addEdge(i, sub); any = true; } }
          if (!any) {
            const hit = resolveAbs(mod);
            if (hit !== undefined) addEdge(i, hit);
            else if (!PY_STDLIB.has(mod.split(".")[0])) countPkg(mod.split(".")[0], i);
          }
        }
      }
      continue;
    }

    // JavaScript family
    const dir = dirOf(f.path);
    const alias = aliases.find((a) => a.dir === "" || f.path.startsWith(a.dir + "/"));
    for (const spec of jsSpecs(f.text)) {
      const clean = spec.split("?")[0];
      if (!clean || /^(https?:|data:|virtual:|\$|#)/.test(clean)) continue;
      if (clean.startsWith(".")) {
        const hit = tryJs(normalize(`${dir}/${clean}`));
        if (hit !== undefined) addEdge(i, hit);
        else if (!ASSET.test(clean)) broken.push([i, spec]);
        continue;
      }
      if (clean.startsWith("/")) { const hit = tryJs(normalize(clean)); if (hit !== undefined) addEdge(i, hit); continue; }
      // tsconfig "paths"
      let done = false;
      if (alias) {
        for (const [pattern, targets] of alias.paths) {
          const star = pattern.indexOf("*");
          const pre = star >= 0 ? pattern.slice(0, star) : pattern;
          const post = star >= 0 ? pattern.slice(star + 1) : "";
          if (star >= 0 ? clean.startsWith(pre) && clean.endsWith(post) && clean.length >= pre.length + post.length : clean === pattern) {
            const middle = star >= 0 ? clean.slice(pre.length, clean.length - post.length) : "";
            for (const t of targets) {
              const hit = tryJs(normalize(`${alias.base}/${t.replace("*", middle)}`));
              if (hit !== undefined) { addEdge(i, hit); done = true; break; }
            }
            if (done) break;
            if (!ASSET.test(clean)) { broken.push([i, spec]); done = true; break; }
          }
        }
        if (!done && alias.base !== alias.dir) {
          const hit = tryJs(normalize(`${alias.base}/${clean}`));
          if (hit !== undefined) { addEdge(i, hit); done = true; }
        }
      }
      if (done) continue;
      // common "@/..." and "~/..." shortcuts even without a tsconfig
      if (/^[@~]\//.test(clean)) {
        const rest = clean.slice(2);
        const root = f.path.split("/")[0];
        const hit = tryJs(`src/${rest}`) ?? tryJs(rest) ?? tryJs(`${root}/src/${rest}`) ?? tryJs(`${root}/${rest}`);
        if (hit !== undefined) { addEdge(i, hit); continue; }
        if (!ASSET.test(clean)) broken.push([i, spec]);
        continue;
      }
      // a package from the same monorepo
      const segs = clean.split("/");
      const pkgName = clean.startsWith("@") ? segs.slice(0, 2).join("/") : segs[0];
      const ws = workspaces.get(pkgName);
      if (ws) {
        const sub = clean.slice(pkgName.length).replace(/^\//, "");
        const hit = sub
          ? tryJs(`${ws.dir}/${sub}`) ?? tryJs(`${ws.dir}/src/${sub}`)
          : ws.entry.map((e) => tryJs(normalize(`${ws.dir}/${e}`)) ?? tryJs(normalize(`${ws.dir}/${e.replace(/^\.?\/?(dist|lib|build)\//, "src/").replace(/\.d\.ts$/, "")}`))).find((x) => x !== undefined)
            ?? tryJs(`${ws.dir}/src/index`) ?? tryJs(`${ws.dir}/index`);
        if (hit !== undefined) { addEdge(i, hit); continue; }
      }
      const bare = pkgName.replace(/^node:/, "");
      if (clean.startsWith("node:") || NODE_BUILTINS.has(bare)) continue;
      countPkg(pkgName, i);
    }
  }

  const packages = [...pkgUse.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 40);
  return { v: 1, files, edges: edgeList, broken: broken.slice(0, 300), packages, languages, truncated };
}
