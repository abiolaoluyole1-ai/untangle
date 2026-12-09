import { ImageResponse } from "next/og";
import { Backdrop, Brand, C, OG_SIZE, ogFonts } from "@/lib/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Untangle: see how your code connects";

const H = 50;
const N = [
  { x: 0, y: 10, w: 170, t: "routes/" },
  { x: 0, y: 105, w: 196, t: "middleware/" },
  { x: 0, y: 200, w: 150, t: "app.js", tone: "ink" },
  { x: 250, y: 58, w: 170, t: "utils.js", tone: "cyan" },
  { x: 228, y: 178, w: 192, t: "old-router.js", tone: "dead" },
];
const L: [number, number, boolean][] = [[0, 3, true], [1, 3, true], [2, 3, true], [2, 4, false]];

export default async function Image() {
  return new ImageResponse(
    (
      <Backdrop>
        <div style={{ display: "flex", width: "100%", padding: "56px 64px", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <Brand size={52} />
            <div style={{ display: "flex", flexDirection: "column", marginTop: 46, fontWeight: 800, fontSize: 84, lineHeight: 0.95, letterSpacing: -4.5 }}>
              <div style={{ display: "flex" }}>see how</div>
              <div style={{ display: "flex" }}>your code</div>
              <div style={{ display: "flex", alignItems: "flex-end" }}>connects<div style={{ width: 15, height: 15, background: C.cyan, marginLeft: 4, marginBottom: 12 }} /></div>
            </div>
            <div style={{ display: "flex", marginTop: "auto", fontSize: 24, color: C.soft }}>Paste a GitHub link. Get the map. Free.</div>
          </div>
          <div style={{ display: "flex", position: "relative", width: 480, height: 300, alignSelf: "center", padding: 0, background: "#ffffff", border: `1.5px solid ${C.line}`, borderRadius: 40, boxShadow: "0 40px 60px -30px rgba(14,26,36,0.45)" }}>
            <div style={{ position: "absolute", left: 30, top: 25, width: 420, height: 250, display: "flex" }}>
              <svg width="420" height="250" viewBox="0 0 420 250">
                {L.map(([a, b, hot], i) => {
                  const p = N[a], q = N[b];
                  const x1 = p.x + p.w, y1 = p.y + H / 2, x2 = q.x, y2 = q.y + H / 2, m = (x1 + x2) / 2;
                  return <path key={i} d={`M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`} fill="none" stroke={hot ? C.cyan : "#c4d4de"} strokeWidth={hot ? 3 : 2.4} />;
                })}
              </svg>
            </div>
            {N.map((n) => (
              <div key={n.t} style={{ position: "absolute", left: 30 + n.x, top: 25 + n.y, width: n.w, height: H, display: "flex", alignItems: "center", padding: "0 22px", borderRadius: 25, fontSize: 20, fontWeight: 600,
                background: n.tone === "ink" ? C.ink : n.tone === "cyan" ? C.cyan : "#ffffff", color: n.tone === "ink" ? "#ffffff" : C.ink,
                border: `2px solid ${n.tone === "dead" ? C.coral : n.tone ? "transparent" : C.line}`, boxShadow: "0 12px 20px -10px rgba(14,26,36,0.35)" }}>
                {n.tone === "dead" && <div style={{ width: 9, height: 9, borderRadius: 9, background: C.coral, marginRight: 10 }} />}
                {n.t}
              </div>
            ))}
          </div>
        </div>
      </Backdrop>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
