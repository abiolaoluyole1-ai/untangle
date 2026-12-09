import "server-only";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Graph, Stats } from "./types";

export interface MapRow { id: string; source: "github" | "upload"; repo: string | null; title: string; stats: Stats; graph: Graph; views: number; created_at: string }
export type MapSummary = Omit<MapRow, "graph">;

/** Offline mode for screenshots: maps live as JSON files in MOCK_DIR. */
const MOCK = process.env.UNTANGLE_MOCK_DIR;
const client = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });

function mockAll(): MapRow[] {
  if (!MOCK || !existsSync(MOCK)) return [];
  return readdirSync(MOCK).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(MOCK, f), "utf8")) as MapRow);
}

export async function saveMap(m: { source: "github" | "upload"; repo: string | null; title: string; stats: Stats; graph: Graph }): Promise<string> {
  if (MOCK) {
    mkdirSync(MOCK, { recursive: true });
    const id = Math.random().toString(36).slice(2, 12);
    writeFileSync(join(MOCK, `${id}.json`), JSON.stringify({ ...m, id, views: 0, created_at: new Date().toISOString() }));
    return id;
  }
  const { data, error } = await client().rpc("cm_save_map", { p_source: m.source, p_repo: m.repo, p_title: m.title, p_stats: m.stats, p_graph: m.graph });
  if (error || !data) throw new Error(error?.message?.includes("busy") ? "Lots of people are mapping right now. Try again in a minute." : "Couldn't save the map. Try again.");
  return data as string;
}

export async function getMap(id: string): Promise<MapRow | null> {
  if (!/^[A-Za-z0-9]{6,16}$/.test(id)) return null;
  if (MOCK) return mockAll().find((m) => m.id === id) ?? null;
  const { data } = await client().from("cm_maps").select("*").eq("id", id).maybeSingle();
  return (data as MapRow) ?? null;
}

export async function getSummary(id: string): Promise<MapSummary | null> {
  if (!/^[A-Za-z0-9]{6,16}$/.test(id)) return null;
  if (MOCK) { const m = mockAll().find((x) => x.id === id); if (!m) return null; const { graph: _g, ...rest } = m; void _g; return rest; }
  const { data } = await client().from("cm_maps").select("id,source,repo,title,stats,views,created_at").eq("id", id).maybeSingle();
  return (data as MapSummary) ?? null;
}

export async function bumpView(id: string) {
  if (MOCK) return;
  await client().rpc("cm_bump_view", { p_id: id });
}

/** A map of the same repo made in the last day, so popular repos aren't downloaded again and again. */
export async function recentFor(repo: string): Promise<string | null> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  if (MOCK) return mockAll().find((m) => m.repo === repo && m.created_at > since)?.id ?? null;
  const { data } = await client().from("cm_maps").select("id").eq("repo", repo).gt("created_at", since).order("created_at", { ascending: false }).limit(1);
  return data?.[0]?.id ?? null;
}

export async function latestPublic(limit = 6): Promise<MapSummary[]> {
  if (MOCK) return mockAll().filter((m) => m.source === "github").sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit).map(({ graph: _g, ...r }) => { void _g; return r; });
  const { data } = await client().from("cm_maps").select("id,source,repo,title,stats,views,created_at").eq("source", "github").order("created_at", { ascending: false }).limit(30);
  // one card per repo
  const seen = new Set<string>();
  return ((data as MapSummary[]) || []).filter((m) => (m.repo && !seen.has(m.repo) ? (seen.add(m.repo), true) : false)).slice(0, limit);
}

/** Same idea as recentFor, for GitLab, Bitbucket and package lookups (matched by title). */
export async function recentByTitle(title: string): Promise<string | null> {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  if (MOCK) return mockAll().find((m) => m.title === title && m.created_at > since)?.id ?? null;
  const { data } = await client().from("cm_maps").select("id").eq("title", title).eq("source", "github").gt("created_at", since).order("created_at", { ascending: false }).limit(1);
  return data?.[0]?.id ?? null;
}
