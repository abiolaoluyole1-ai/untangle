import { gunzipSync, unzipSync } from "fflate";
import type { SourceFile } from "./types";

/** Folders that are never the project's own code. */
const SKIP_DIRS = new Set([
  "node_modules", ".git", ".next", ".nuxt", ".svelte-kit", ".turbo", ".cache", ".vercel", ".output", "dist", "build", "out",
  "coverage", "vendor", "bower_components", "__pycache__", ".venv", "venv", "env", ".tox", ".mypy_cache", ".pytest_cache",
  "site-packages", "target", ".idea", ".vscode", ".yarn", ".pnpm-store", "storybook-static", "public", "static",
]);

/** Files we read: code we can map, plus other code we only count, plus the configs that explain imports. */
export const MAP_EXT = /\.(m?[jt]sx?|cjs|cts|vue|svelte|py)$/i;
const COUNT_EXT = /\.(go|rs|java|kt|kts|rb|php|cs|c|h|cc|cpp|hpp|swift|dart|scala|css|scss|sass|less|html|sql|sh|lua|ex|exs|r)$/i;
const CONFIG = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/i;

export const LIMITS = { files: 4000, fileBytes: 400_000, totalBytes: 45_000_000, zipBytes: 60_000_000 };

export function wanted(path: string): boolean {
  if (path.endsWith("/")) return false;
  const parts = path.split("/");
  for (let i = 0; i < parts.length - 1; i++) if (SKIP_DIRS.has(parts[i]) || parts[i].startsWith(".")) return false;
  const name = parts[parts.length - 1];
  if (/\.min\.(js|css)$/i.test(name) || /\.(d\.ts|map)$/i.test(name) || /-lock\.|\.lock$/i.test(name)) return false;
  return MAP_EXT.test(name) || COUNT_EXT.test(name) || CONFIG.test(path);
}

type Raw = Record<string, Uint8Array>;

function makeFilter(subdir?: string | null) {
  let count = 0, total = 0;
  const state = { truncated: false };
  const sub = subdir ? subdir.replace(/^\/+|\/+$/g, "") + "/" : null;
  const keep = (name: string, size: number) => {
    if (!wanted(name) || size > LIMITS.fileBytes) return false;
    // a monorepo package: keep only its folder (archives from code hosts have one top folder first)
    if (sub && !name.split("/").slice(1).join("/").startsWith(sub)) return false;
    if (count >= LIMITS.files || total + size > LIMITS.totalBytes) { state.truncated = true; return false; }
    count++; total += size;
    return true;
  };
  return { keep, state, sub };
}

function finish(raw: Raw, sub: string | null): SourceFile[] {
  const names = Object.keys(raw);
  // code hosts put everything inside one folder; drop it so paths start at the repo root
  const first = names[0]?.split("/")[0];
  const strip = first && names.every((n) => n.startsWith(first + "/")) ? first.length + 1 : 0;
  const dec = new TextDecoder("utf-8", { fatal: false });
  const files: SourceFile[] = [];
  for (const n of names) {
    let path = n.slice(strip);
    if (sub && path.startsWith(sub)) path = path.slice(sub.length);
    if (!path) continue;
    files.push({ path, text: dec.decode(raw[n]) });
  }
  return files;
}

/** Opens a zip and returns its text files, with the top folder removed. */
export function filesFromZip(data: Uint8Array, subdir?: string | null): { files: SourceFile[]; truncated: boolean } {
  const f = makeFilter(subdir);
  const raw = unzipSync(data, { filter: (e) => f.keep(e.name, e.originalSize) });
  return { files: finish(raw, f.sub), truncated: f.state.truncated };
}

/** Same for a .tar.gz (GitLab sometimes refuses zips). */
export function filesFromTarGz(data: Uint8Array, subdir?: string | null): { files: SourceFile[]; truncated: boolean } {
  const tar = gunzipSync(data);
  const f = makeFilter(subdir);
  const raw: Raw = {};
  const str = (a: number, b: number) => { let e = a; while (e < b && tar[e] !== 0) e++; return new TextDecoder().decode(tar.subarray(a, e)); };
  let off = 0, longName: string | null = null;
  while (off + 512 <= tar.length) {
    if (tar[off] === 0) break;
    const size = parseInt(str(off + 124, off + 136).trim() || "0", 8) || 0;
    const type = String.fromCharCode(tar[off + 156] || 48);
    const prefix = str(off + 345, off + 500);
    const name = longName ?? (prefix ? `${prefix}/${str(off, off + 100)}` : str(off, off + 100));
    longName = null;
    const body = off + 512;
    if (type === "x" || type === "L") {
      const text = new TextDecoder().decode(tar.subarray(body, body + size));
      longName = type === "L" ? text.replace(/\0+$/, "") : (text.match(/\d+ path=([^\n]+)\n/)?.[1] ?? null);
    } else if ((type === "0" || type === "\0") && f.keep(name, size)) {
      raw[name] = tar.slice(body, body + size);
    }
    off = body + Math.ceil(size / 512) * 512;
  }
  return { files: finish(raw, f.sub), truncated: f.state.truncated };
}
