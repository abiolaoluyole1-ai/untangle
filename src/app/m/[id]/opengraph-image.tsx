import { ImageResponse } from "next/og";
import { getSummary } from "@/lib/db";
import { fmt } from "@/lib/insights";
import { Backdrop, Brand, C, OG_SIZE, ogFonts } from "@/lib/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Code map on Untangle";

const LANG: Record<string, string> = { TypeScript: "#3b82f6", JavaScript: "#fbbf24", Python: "#34d399", Vue: "#4ade80", Svelte: "#fb923c", CSS: "#c084fc", HTML: "#f87171" };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getSummary(id);
  const title = m?.title || "Code map";
  const s = m?.stats;
  const total = s ? s.languages.reduce((a, [, n]) => a + n, 0) || 1 : 1;
  const tiles: [string, string, string, string][] = s ? [[fmt(s.files), "files", C.ink, "#ffffff"], [fmt(s.edges), "imports", "#ffffff", C.ink], [String(s.unused), "possibly unused", C.ink, C.cyan], [String(s.cycles), "import loops", C.ink, "#ffffff"]] : [];
  const big = title.length > 26 ? 52 : 68;
  return new ImageResponse(
    (
      <Backdrop>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", padding: "52px 64px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Brand size={46} />
            <div style={{ display: "flex", padding: "10px 20px", borderRadius: 999, background: C.ink, color: "#ffffff", fontSize: 20, fontWeight: 600 }}>Code map</div>
          </div>
          <div style={{ display: "flex", marginTop: 46, fontWeight: 800, fontSize: big, letterSpacing: -3, lineHeight: 1 }}>{title}</div>
          {s?.top && <div style={{ display: "flex", marginTop: 14, fontSize: 24, color: C.soft }}>Core file:&nbsp;<span style={{ color: "#0092c4" }}>{s.top.length > 48 ? "…" + s.top.slice(-47) : s.top}</span></div>}
          <div style={{ display: "flex", gap: 16, marginTop: "auto" }}>
            {tiles.map(([v, k, color, bg]) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 28px", background: bg, border: bg === "#ffffff" ? `1.5px solid ${C.line}` : "1.5px solid transparent", borderRadius: 60, boxShadow: "0 22px 34px -20px rgba(14,26,36,0.5)" }}>
                <div style={{ display: "flex", fontWeight: 800, fontSize: 44, color, letterSpacing: -1.5 }}>{v}</div>
                <div style={{ display: "flex", fontSize: 18, color: bg === C.ink ? "rgba(255,255,255,0.7)" : C.soft }}>{k}</div>
              </div>
            ))}
          </div>
          {s && (
            <div style={{ display: "flex", marginTop: 22, height: 12, borderRadius: 6, overflow: "hidden", background: C.line }}>
              {s.languages.map(([k, n]) => <div key={k} style={{ display: "flex", width: `${(n / total) * 100}%`, height: 12, background: LANG[k] || "#64748b" }} />)}
            </div>
          )}
        </div>
      </Backdrop>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
