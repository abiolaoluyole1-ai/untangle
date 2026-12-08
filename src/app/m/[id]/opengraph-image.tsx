import { ImageResponse } from "next/og";
import { getSummary } from "@/lib/db";
import { fmt } from "@/lib/insights";
import { Backdrop, Brand, C, OG_SIZE, ogFonts } from "@/lib/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Code map on RepoAtlas";

const LANG: Record<string, string> = { TypeScript: "#3b82f6", JavaScript: "#fbbf24", Python: "#34d399", Vue: "#4ade80", Svelte: "#fb923c", CSS: "#c084fc", HTML: "#f87171" };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getSummary(id);
  const title = m?.title || "Code map";
  const s = m?.stats;
  const total = s ? s.languages.reduce((a, [, n]) => a + n, 0) || 1 : 1;
  const tiles: [string, string, string][] = s ? [[fmt(s.files), "files", C.text], [fmt(s.edges), "imports", C.cyan], [String(s.unused), "possibly unused", C.coral], [String(s.cycles), "import loops", C.amber]] : [];
  const big = title.length > 26 ? 52 : 68;
  return new ImageResponse(
    (
      <Backdrop>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: "52px 64px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Brand size={46} />
            <div style={{ display: "flex", padding: "8px 16px", borderRadius: 999, border: "1.5px solid rgba(34,211,238,0.4)", background: "rgba(34,211,238,0.08)", color: C.cyan, fontSize: 20 }}>Code map</div>
          </div>
          <div style={{ display: "flex", marginTop: 50, fontFamily: "Display", fontSize: big, letterSpacing: -2, lineHeight: 1.05 }}>{title}</div>
          {s?.top && <div style={{ display: "flex", marginTop: 14, fontSize: 24, color: C.soft }}>Core file:&nbsp;<span style={{ color: C.cyan }}>{s.top.length > 48 ? "…" + s.top.slice(-47) : s.top}</span></div>}
          <div style={{ display: "flex", gap: 16, marginTop: "auto" }}>
            {tiles.map(([v, k, color]) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 20px", background: C.panel, border: `1.5px solid ${C.line}`, borderRadius: 18, boxShadow: "0 16px 30px rgba(0,0,0,0.6)" }}>
                <div style={{ display: "flex", fontFamily: "Display", fontSize: 46, color }}>{v}</div>
                <div style={{ display: "flex", fontSize: 19, color: C.muted }}>{k}</div>
              </div>
            ))}
          </div>
          {s && (
            <div style={{ display: "flex", marginTop: 22, height: 10, borderRadius: 5, overflow: "hidden", background: C.slate }}>
              {s.languages.map(([k, n]) => <div key={k} style={{ display: "flex", width: `${(n / total) * 100}%`, height: 10, background: LANG[k] || "#64748b" }} />)}
            </div>
          )}
        </div>
      </Backdrop>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
