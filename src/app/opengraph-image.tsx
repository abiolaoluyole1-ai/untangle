import { ImageResponse } from "next/og";
import { Backdrop, Brand, C, OG_SIZE, ogFonts } from "@/lib/og";

export const runtime = "nodejs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Untangle: see how any codebase fits together";

const W = 200, H = 58;
const N = [
  { x: 0, y: 20, t: "routes/", s: "12 files" },
  { x: 0, y: 130, t: "middleware/", s: "8 files" },
  { x: 0, y: 240, t: "app.js", s: "imports 9" },
  { x: 270, y: 75, t: "utils.js", s: "used by 31 files", hot: true },
  { x: 270, y: 200, t: "old-router.js", s: "not imported", dead: true },
];
const L: [number, number, boolean][] = [[0, 3, true], [1, 3, true], [2, 3, true], [2, 4, false]];

export default async function Image() {
  return new ImageResponse(
    (
      <Backdrop>
        <div style={{ display: "flex", width: "100%", padding: "56px 64px", gap: 30 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <Brand size={54} />
            <div style={{ display: "flex", flexDirection: "column", marginTop: 58, fontFamily: "Display", fontSize: 70, lineHeight: 1.02, letterSpacing: -2.5 }}>
              <div style={{ display: "flex" }}>See how any</div>
              <div style={{ display: "flex" }}>codebase</div>
              <div style={{ display: "flex", backgroundImage: "linear-gradient(100deg, #ffffff 0%, #8fe1ff 35%, #00b4f0 75%)", backgroundClip: "text", color: "transparent" }}>fits together.</div>
            </div>
            <div style={{ display: "flex", marginTop: "auto", fontSize: 24, color: C.soft }}>Paste a GitHub link. Get the map. Free.</div>
          </div>
          <div style={{ display: "flex", position: "relative", width: 500, height: 320, alignSelf: "center", background: C.panel, border: `1.5px solid ${C.line}`, borderRadius: 26, boxShadow: "0 30px 70px -20px rgba(0,180,240,0.35)" }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 500, height: 320, display: "flex" }}><svg width="500" height="320" viewBox="0 0 500 320">
              {L.map(([a, b, hot], i) => {
                const p = N[a], q = N[b];
                const x1 = 14 + p.x + W, y1 = 14 + p.y + H / 2, x2 = 14 + q.x, y2 = 14 + q.y + H / 2, m = (x1 + x2) / 2;
                return <path key={i} d={`M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`} fill="none" stroke={hot ? C.cyan : "#2b4558"} strokeWidth={hot ? 3 : 2} />;
              })}
            </svg></div>
            {N.map((n) => (
              <div key={n.t} style={{ position: "absolute", left: 14 + n.x, top: 14 + n.y, width: W, height: H, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 14px", background: C.slate, borderRadius: 12, border: `2px solid ${n.hot ? C.cyan : n.dead ? "rgba(251,113,133,0.7)" : C.line}`, boxShadow: n.hot ? "0 0 24px rgba(0,180,240,0.45)" : "0 10px 20px rgba(0,0,0,0.6)" }}>
                <div style={{ display: "flex", fontSize: 19, fontWeight: 600, color: C.text }}>{n.t}</div>
                <div style={{ display: "flex", fontSize: 14, color: n.dead ? C.coral : C.muted }}>{n.s}</div>
              </div>
            ))}
          </div>
        </div>
      </Backdrop>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
