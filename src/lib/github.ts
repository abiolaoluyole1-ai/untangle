import "server-only";
import { LIMITS, wanted } from "./collect";
import type { SourceFile } from "./types";

/** Where a project's code lives, worked out from whatever the visitor pasted. */
export interface Source {
  host: "github" | "gitlab" | "bitbucket";
  /** owner/repo (GitLab can have nested groups: group/sub/repo) */
  path: string;
  ref: string | null;
  /** only map this folder (monorepo packages found through npm) */
  dir: string | null;
  /** how we found it, shown on the map */
  via: string | null;
}

export class FetchError extends Error {}

const UA = { "user-agent": "Untangle (iblox-untangle.vercel.app)" };
const WEBSITE_HINT = "Paste a GitHub, GitLab or Bitbucket link, or a package name like express or flask. A website address can't be mapped, because live sites don't include their original code.";

/** Reads a git URL in any of the shapes package registries use. */
export function parseGitUrl(raw: string): Omit<Source, "via"> | null {
  let s = raw.trim().replace(/^git\+/, "").replace(/^(git|ssh|https?):\/\//, "").replace(/^git@/, "").replace(/\.git$/, "").replace(/\/+$/, "");
  s = s.replace(/^(github\.com|gitlab\.com|bitbucket\.org):/, "$1/").replace(/^www\./, "");
  const short = s.match(/^(github|gitlab|bitbucket):(.+)$/);
  if (short) s = `${short[1] === "bitbucket" ? "bitbucket.org" : short[1] + ".com"}/${short[2]}`;
  const m = s.match(/^(github\.com|gitlab\.com|bitbucket\.org)\/(.+)$/);
  if (!m) return null;
  const host = m[1].startsWith("github") ? "github" : m[1].startsWith("gitlab") ? "gitlab" : "bitbucket";
  let rest = m[2].split(/[?#]/)[0];
  let ref: string | null = null, dir: string | null = null;
  const tree = rest.match(/^(.+?)\/(?:-\/)?(?:tree|src)\/([^/]+)(?:\/(.+))?$/);
  if (tree) { rest = tree[1]; ref = decodeURIComponent(tree[2]); dir = tree[3] ? decodeURIComponent(tree[3]) : null; }
  const parts = rest.split("/").filter(Boolean);
  if (host !== "gitlab" && parts.length > 2) parts.length = 2;
  if (parts.length < 2 || parts.some((p) => !/^[A-Za-z0-9_.-]{1,100}$/.test(p) || p === "." || p === "..")) return null;
  return { host, path: parts.join("/"), ref, dir };
}

async function getJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(url, { headers: { ...UA, accept: "application/json" }, signal: AbortSignal.timeout(10000) });
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch { return null; }
}

/** Looks a package name up on npm, then PyPI, and returns where its code lives. */
async function fromPackage(name: string, only?: "npm" | "pypi"): Promise<Source> {
  if (only !== "pypi") {
    const npm = await getJson(`https://registry.npmjs.org/${encodeURIComponent(name).replace("%40", "@")}`);
    if (npm) {
      const repo = npm.repository as string | { url?: string; directory?: string } | undefined;
      const url = typeof repo === "string" ? (repo.includes(":") || repo.includes(".") ? repo : `github:${repo}`) : repo?.url;
      const found = url ? parseGitUrl(url) : null;
      if (found) return { ...found, dir: (typeof repo === "object" && repo?.directory) || found.dir, via: `npm package “${name}”` };
      if (only === "npm") throw new FetchError(`The npm package “${name}” doesn't say where its code lives.`);
    }
  }
  if (only !== "npm") {
    const py = await getJson(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
    const info = py?.info as { project_urls?: Record<string, string> | null; home_page?: string | null } | undefined;
    if (info) {
      const urls = Object.entries(info.project_urls || {});
      const ranked = [...urls.filter(([k]) => /source|repo|code|github|gitlab/i.test(k)), ...urls, ["home", info.home_page || ""] as [string, string]];
      for (const [, u] of ranked) { const f = u && parseGitUrl(u); if (f) return { ...f, via: `PyPI package “${name}”` }; }
      throw new FetchError(`The Python package “${name}” doesn't link to its code.`);
    }
  }
  throw new FetchError(`We couldn't find a package called “${name}” on npm or PyPI. Check the spelling, or paste the repo link instead.`);
}

/** Turns whatever was pasted into a code source. */
export async function resolveSource(input: string): Promise<Source> {
  const s = input.trim();
  if (!s) throw new FetchError("Paste a GitHub link or a package name first.");
  const forced = s.match(/^(npm|pypi|pip):\s*(.+)$/i);
  if (forced) return fromPackage(forced[2].trim(), forced[1].toLowerCase() === "npm" ? "npm" : "pypi");
  const git = parseGitUrl(s);
  if (git) return { ...git, via: null };
  if (/^@[\w.-]+\/[\w.-]+$/.test(s)) return fromPackage(s, "npm");
  if (/^[\w.-]{1,100}\/[\w.-]{1,100}$/.test(s)) return { host: "github", path: s, ref: null, dir: null, via: null };
  if (/^[A-Za-z0-9][\w.-]{0,100}$/.test(s) && !/\.(com|org|net|io|dev|app|ng|co|ai|xyz|site)$/i.test(s)) return fromPackage(s.toLowerCase());
  throw new FetchError(WEBSITE_HINT);
}

/** Web links for the source, so the map can open files where they live. */
export function webLinks(src: Source): { web: string; blob: string; label: string } {
  const ref = src.ref || "HEAD";
  const dir = src.dir ? `${src.dir.replace(/\/+$/, "")}/` : "";
  if (src.host === "gitlab") return { web: `https://gitlab.com/${src.path}`, blob: `https://gitlab.com/${src.path}/-/blob/${ref}/${dir}`, label: "GitLab" };
  if (src.host === "bitbucket") return { web: `https://bitbucket.org/${src.path}`, blob: `https://bitbucket.org/${src.path}/src/${ref}/${dir}`, label: "Bitbucket" };
  return { web: `https://github.com/${src.path}`, blob: `https://github.com/${src.path}/blob/${ref}/${dir}`, label: "GitHub" };
}

async function zipUrl(src: Source): Promise<string[]> {
  if (src.host === "github") {
    const refs = src.ref ? [src.ref] : ["HEAD", "main", "master"];
    return refs.map((r) => `https://github.com/${src.path}/archive/${encodeURIComponent(r).replace(/%2F/g, "/")}.zip`);
  }
  const name = src.path.split("/").pop()!;
  if (src.host === "gitlab") {
    let ref = src.ref;
    if (!ref) { const p = await getJson(`https://gitlab.com/api/v4/projects/${encodeURIComponent(src.path)}`); ref = (p?.default_branch as string) || null; }
    if (!ref) throw new FetchError("We couldn't find that GitLab project. Make sure it's public.");
    // the API archive works for public projects without a login; the web link is a fallback
    const id = encodeURIComponent(src.path), r = encodeURIComponent(ref);
    return [`https://gitlab.com/api/v4/projects/${id}/repository/archive.zip?sha=${r}`, `https://gitlab.com/api/v4/projects/${id}/repository/archive.tar.gz?sha=${r}`, `https://gitlab.com/${src.path}/-/archive/${r}/${name}-${r}.tar.gz`];
  }
  let ref = src.ref;
  if (!ref) { const p = await getJson(`https://api.bitbucket.org/2.0/repositories/${src.path}`); ref = ((p?.mainbranch as { name?: string })?.name) || null; }
  if (!ref) throw new FetchError("We couldn't find that Bitbucket repo. Make sure it's public.");
  return [`https://bitbucket.org/${src.path}/get/${encodeURIComponent(ref)}.zip`];
}

/** Downloads the code as one zip (no API keys or tokens needed for public code). */
export async function downloadRepo(src: Source): Promise<{ data: Uint8Array; tar: boolean }> {
  const tooBig = "That project is too big to map here (over 60 MB). Try a smaller one, or upload a zip of just the folder you care about.";
  let res: Response | null = null;
  let tar = false;
  for (const url of await zipUrl(src)) {
    tar = url.includes(".tar.gz");
    res = await fetch(url, { redirect: "follow", headers: { ...UA, accept: tar ? "application/gzip, */*" : "application/zip, */*" } });
    if (res.ok) break;
    console.warn("zip download", res.status, url);
  }
  if (!res || res.status === 404 || res.status === 401 || res.status === 403) throw new FetchError("We couldn't find that repo. Check the link, and make sure it's public.");
  if (!res.ok || !res.body) throw new FetchError("The code host didn't send the code. Try again in a moment.");
  if (Number(res.headers.get("content-length") || 0) > LIMITS.zipBytes) throw new FetchError(tooBig);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > LIMITS.zipBytes) { await reader.cancel(); throw new FetchError(tooBig); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return { data: out, tar };
}

/** GitLab refuses archive downloads from cloud servers, so read the file list and each file through its API instead. */
export async function gitlabFiles(src: Source): Promise<{ files: SourceFile[]; truncated: boolean }> {
  const id = encodeURIComponent(src.path);
  const api = `https://gitlab.com/api/v4/projects/${id}`;
  const get = async (url: string): Promise<Response> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (r && r.status === 429 && attempt === 0) { await new Promise((ok) => setTimeout(ok, 1500)); continue; }
      if (r) return r;
    }
    throw new FetchError("GitLab didn't answer. Try again in a moment.");
  };
  let ref = src.ref;
  if (!ref) {
    const p = await get(api);
    if (!p.ok) throw new FetchError("We couldn't find that GitLab project. Check the link, and make sure it's public.");
    ref = ((await p.json()) as { default_branch?: string }).default_branch || null;
    if (!ref) throw new FetchError("That GitLab project looks empty.");
  }
  const sub = src.dir ? src.dir.replace(/^\/+|\/+$/g, "") + "/" : "";
  // 1. list every file (the tree comes in pages of 100)
  const paths: string[] = [];
  let next: string | null = `${api}/repository/tree?recursive=true&per_page=100&ref=${encodeURIComponent(ref)}&pagination=keyset${sub ? `&path=${encodeURIComponent(sub.slice(0, -1))}` : ""}`;
  let listed = 0, truncated = false;
  while (next) {
    const r = await get(next);
    if (!r.ok) {
      if (!listed) throw new FetchError("We couldn't read that GitLab project's files. Make sure it's public.");
      truncated = true; break;
    }
    const items = (await r.json()) as { path: string; type: string }[];
    listed += items.length;
    for (const it of items) if (it.type === "blob" && wanted(it.path)) paths.push(it.path);
    if (listed >= 6000) { truncated = true; break; }
    const link = r.headers.get("link") || "";
    const m = link.match(/<([^>]+)>;\s*rel="next"/);
    if (m) next = m[1];
    else { const page = r.headers.get("x-next-page"); next = page ? next.replace(/([?&])page=\d+/, "").concat(`&page=${page}`) : null; }
  }
  // 2. download the files we can map, 12 at a time, within the size limits
  const keep = paths.slice(0, LIMITS.files);
  if (paths.length > keep.length) truncated = true;
  const files: SourceFile[] = [];
  let total = 0, i = 0, stop = false;
  const worker = async () => {
    while (!stop && i < keep.length) {
      const path = keep[i++];
      const r = await get(`${api}/repository/files/${encodeURIComponent(path)}/raw?ref=${encodeURIComponent(ref!)}`).catch(() => null);
      if (!r || !r.ok) continue;
      const text = await r.text();
      if (text.length > LIMITS.fileBytes) continue;
      if (total + text.length > LIMITS.totalBytes) { stop = true; truncated = true; break; }
      total += text.length;
      files.push({ path: sub && path.startsWith(sub) ? path.slice(sub.length) : path, text });
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  if (!files.length) throw new FetchError("We couldn't download any files from that GitLab project.");
  return { files, truncated };
}
