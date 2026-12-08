import { after } from "next/server";
import { notFound } from "next/navigation";
import Atlas from "@/components/atlas/Atlas";
import { bumpView, getMap, getSummary } from "@/lib/db";
import { fmt } from "@/lib/insights";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getSummary(id);
  if (!m) return { title: "Map not found", robots: { index: false } };
  const s = m.stats;
  const title = `${m.title} code map`;
  const description = `Interactive map of ${m.title}: ${fmt(s.files)} files, ${fmt(s.edges)} imports, ${s.unused} possibly unused files and ${s.cycles} circular imports.${s.top ? ` Core file: ${s.top}.` : ""}`;
  return {
    title, description,
    alternates: { canonical: `/m/${id}` },
    robots: { index: m.source === "github", follow: true },
    openGraph: { title, description, url: `/m/${id}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function MapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMap(id);
  if (!m) notFound();
  after(() => bumpView(id).catch(() => {}));
  return <Atlas graph={m.graph} meta={{ id: m.id, title: m.title, repo: m.repo, source: m.source, created: m.created_at, views: m.views }} />;
}
