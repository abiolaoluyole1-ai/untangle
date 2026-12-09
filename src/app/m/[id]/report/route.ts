import { getMap } from "@/lib/db";
import { buildReport } from "@/lib/report";

export const runtime = "nodejs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://iblox-untangle.vercel.app";

/** GET /m/{id}/report: the map's code health report as a PDF. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMap(id);
  if (!m) return new Response("Map not found", { status: 404 });
  const pdf = await buildReport(m.graph, { title: m.title, url: `${SITE}/m/${m.id}`, source: m.source, created: m.created_at });
  const name = `Untangle report ${m.title}`.replace(/[^A-Za-z0-9 ._-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${name}.pdf"`,
      "cache-control": "public, max-age=300",
    },
  });
}
