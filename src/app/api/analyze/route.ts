import { NextResponse } from "next/server";
import { analyze } from "@/lib/analyze";
import { filesFromZip } from "@/lib/collect";
import { recentFor, saveMap } from "@/lib/db";
import { downloadRepo, FetchError, parseRepo } from "@/lib/github";
import { statsOf } from "@/lib/insights";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { url?: string; fresh?: boolean };
  const r = parseRepo(String(body.url || ""));
  if (!r) return NextResponse.json({ error: "Paste a GitHub link like github.com/owner/repo." }, { status: 400 });
  const key = `${r.owner}/${r.repo}`;
  try {
    if (!r.ref && !body.fresh) {
      const cached = await recentFor(key);
      if (cached) return NextResponse.json({ id: cached, cached: true });
    }
    const zip = await downloadRepo(r);
    const { files, truncated } = filesFromZip(zip);
    const graph = analyze(files, truncated);
    if (!graph.files.length) {
      const langs = Object.entries(graph.languages).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 2).join(" and ");
      return NextResponse.json({ error: langs ? `This repo is mostly ${langs}. RepoAtlas maps JavaScript, TypeScript and Python for now.` : "We didn't find any JavaScript, TypeScript or Python files in this repo." }, { status: 422 });
    }
    const id = await saveMap({ source: "github", repo: r.ref ? null : key, title: r.ref ? `${key} @ ${r.ref}`.slice(0, 120) : key, stats: statsOf(graph), graph });
    return NextResponse.json({ id });
  } catch (e) {
    const msg = e instanceof FetchError || (e instanceof Error && /Try again/.test(e.message)) ? e.message : "Something went wrong reading that repo. Try again.";
    if (!(e instanceof FetchError)) console.error("analyze failed", key, e);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
