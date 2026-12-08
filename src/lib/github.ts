import "server-only";
import { LIMITS } from "./collect";

export interface RepoRef { owner: string; repo: string; ref: string | null }

/** Accepts "owner/repo", github.com links (with /tree/branch), or .git URLs. */
export function parseRepo(input: string): RepoRef | null {
  const s = input.trim().replace(/^git@github\.com:/, "github.com/").replace(/\.git$/, "").replace(/\/+$/, "");
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})(?:\/tree\/([^?#]+))?(?:[?#].*)?$/);
  if (!m || m[1] === "." || m[2] === ".") return null;
  return { owner: m[1], repo: m[2], ref: m[3] ? decodeURIComponent(m[3]) : null };
}

export class FetchError extends Error {}

/** Downloads a public repo as one zip (no GitHub API, so no token or rate limit to worry about). */
export async function downloadRepo(r: RepoRef): Promise<Uint8Array> {
  const headers = { "user-agent": "RepoAtlas (iblox-repoatlas.vercel.app)" };
  const refs = r.ref ? [encodeURIComponent(r.ref).replace(/%2F/g, "/")] : ["HEAD", "main", "master"];
  let res: Response | null = null;
  for (const ref of refs) {
    // github.com/…/archive redirects to codeload with the right default branch
    res = await fetch(`https://github.com/${r.owner}/${r.repo}/archive/${ref}.zip`, { redirect: "follow", headers });
    if (res.status !== 404) break;
  }
  if (!res || res.status === 404) throw new FetchError("We couldn't find that repo. Check the link, and make sure the repo is public.");
  if (!res.ok || !res.body) throw new FetchError("GitHub didn't send the code. Try again in a moment.");
  const len = Number(res.headers.get("content-length") || 0);
  if (len > LIMITS.zipBytes) throw new FetchError("That repo is too big to map here (over 60 MB). Try a smaller one, or upload a zip of just the folder you care about.");
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > LIMITS.zipBytes) { await reader.cancel(); throw new FetchError("That repo is too big to map here (over 60 MB). Try a smaller one, or upload a zip of just the folder you care about."); }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}
