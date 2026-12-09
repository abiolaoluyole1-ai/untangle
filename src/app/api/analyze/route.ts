import { NextResponse } from "next/server";
import { analyze } from "@/lib/analyze";
import { filesFromTarGz, filesFromZip } from "@/lib/collect";
import { recentByTitle, recentFor, saveMap } from "@/lib/db";
import { downloadRepo, FetchError, gitlabFiles, resolveSource, webLinks } from "@/lib/github";
import { statsOf } from "@/lib/insights";

export const runtime = "nodejs";
export const maxDuration = 120;

/** GET /api/analyze?repo=owner/repo, handy for links and quick checks. */
export async function GET(req: Request) {
  const repo = new URL(req.url).searchParams.get("repo") || "";
  return run({ url: repo });
}

export async function POST(req: Request) {
  return run((await req.json().catch(() => ({}))) as { url?: string; fresh?: boolean });
}

async function run(body: { url?: string; fresh?: boolean }) {
  let key = String(body.url || "").slice(0, 300);
  try {
    const src = await resolveSource(key);
    // plain GitHub repos are cached by owner/repo; everything else by its title
    const plain = src.host === "github" && !src.ref && !src.dir;
    const title = `${src.host === "github" ? "" : src.host === "gitlab" ? "gitlab.com/" : "bitbucket.org/"}${src.path}${src.dir ? ` / ${src.dir}` : ""}${src.ref ? ` @ ${src.ref}` : ""}`.slice(0, 120);
    key = title;
    if (!body.fresh) {
      const cached = plain ? await recentFor(src.path) : await recentByTitle(title);
      if (cached) return NextResponse.json({ id: cached, cached: true });
    }
    let got: { files: import("@/lib/types").SourceFile[]; truncated: boolean };
    if (src.host === "gitlab") got = await gitlabFiles(src);
    else {
      const dl = await downloadRepo(src);
      got = dl.tar ? filesFromTarGz(dl.data, src.dir) : filesFromZip(dl.data, src.dir);
    }
    const { files, truncated } = got;
    const graph = analyze(files, truncated);
    if (!graph.files.length) {
      const langs = Object.entries(graph.languages).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 2).join(" and ");
      return NextResponse.json({ error: langs ? `This project is mostly ${langs}. Untangle maps JavaScript, TypeScript and Python for now.` : "We didn't find any JavaScript, TypeScript or Python files in this project." }, { status: 422 });
    }
    graph.src = { ...webLinks(src), via: src.via };
    const id = await saveMap({ source: "github", repo: plain ? src.path : null, title, stats: statsOf(graph), graph });
    return NextResponse.json({ id });
  } catch (e) {
    const known = e instanceof FetchError || (e instanceof Error && /Try again/.test(e.message));
    if (!known) console.error("analyze failed", key, e);
    return NextResponse.json({ error: known ? (e as Error).message : "Something went wrong reading that project. Try again." }, { status: known ? 400 : 502 });
  }
}
