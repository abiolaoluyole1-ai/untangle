import { unzipSync } from "fflate";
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

function wanted(path: string): boolean {
  if (path.endsWith("/")) return false;
  const parts = path.split("/");
  for (let i = 0; i < parts.length - 1; i++) if (SKIP_DIRS.has(parts[i]) || parts[i].startsWith(".")) return false;
  const name = parts[parts.length - 1];
  if (/\.min\.(js|css)$/i.test(name) || /\.(d\.ts|map)$/i.test(name) || /-lock\.|\.lock$/i.test(name)) return false;
  return MAP_EXT.test(name) || COUNT_EXT.test(name) || CONFIG.test(path);
}

/** Opens a zip and returns its text files, with GitHub's "repo-branch/" top folder removed. */
export function filesFromZip(data: Uint8Array, subdir?: string | null): { files: SourceFile[]; truncated: boolean } {
  let count = 0, total = 0, truncated = false;
  const sub = subdir ? subdir.replace(/^\/+|\/+$/g, "") + "/" : null;
  const raw = unzipSync(data, {
    filter: (f) => {
      if (!wanted(f.name) || f.originalSize > LIMITS.fileBytes) return false;
      // a monorepo package: keep only its folder (zips from code hosts have one top folder first)
      if (sub && !f.name.split("/").slice(1).join("/").startsWith(sub)) return false;
      if (count >= LIMITS.files || total + f.originalSize > LIMITS.totalBytes) { truncated = true; return false; }
      count++; total += f.originalSize;
      return true;
    },
  });
  const names = Object.keys(raw);
  // GitHub zips put everything inside one folder; drop it so paths start at the repo root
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
  return { files, truncated };
}
