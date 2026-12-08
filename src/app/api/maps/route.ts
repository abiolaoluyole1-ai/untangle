import { NextResponse } from "next/server";
import { saveMap } from "@/lib/db";
import { statsOf } from "@/lib/insights";
import type { Graph } from "@/lib/types";

export const runtime = "nodejs";

/** Saves a map that the browser built from an uploaded zip (the zip itself never leaves the visitor's device). */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 4_000_000) return NextResponse.json({ error: "That project is too big to save. Try a zip of one folder." }, { status: 413 });
  let body: { title?: string; graph?: Graph };
  try { body = JSON.parse(text); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const g = body.graph;
  const ok = g && g.v === 1 && Array.isArray(g.files) && Array.isArray(g.edges) && g.files.length > 0 && g.files.length <= 4000
    && g.files.every((f) => f && typeof f.p === "string" && f.p.length < 400 && typeof f.n === "number" && typeof f.l === "string")
    && g.edges.every((e) => Array.isArray(e) && e.length === 2 && Number.isInteger(e[0]) && Number.isInteger(e[1]) && e[0] >= 0 && e[1] >= 0 && e[0] < g.files.length && e[1] < g.files.length);
  if (!ok) return NextResponse.json({ error: "That map didn't look right. Try again." }, { status: 400 });
  const graph: Graph = { v: 1, files: g.files, edges: g.edges, broken: (g.broken || []).slice(0, 300), packages: (g.packages || []).slice(0, 40), languages: g.languages || {}, truncated: !!g.truncated };
  const title = String(body.title || "Uploaded project").replace(/\.zip$/i, "").replace(/[^\w .@/()+-]/g, "").trim().slice(0, 80) || "Uploaded project";
  try {
    const id = await saveMap({ source: "upload", repo: null, title, stats: statsOf(graph), graph });
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't save the map." }, { status: 502 });
  }
}
