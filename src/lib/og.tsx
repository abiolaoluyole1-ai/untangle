import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };
export const C = { bg: "#05070a", panel: "#0c1117", slate: "#151c26", line: "#243040", text: "#eef3f8", soft: "#b4c1d1", muted: "#8494a8", cyan: "#22d3ee", blue: "#3b82f6", coral: "#fb7185", amber: "#fbbf24" };

export async function ogFonts() {
  const nm = join(process.cwd(), "node_modules/@fontsource");
  const [sg, inter4, inter6] = await Promise.all([
    readFile(join(nm, "space-grotesk/files/space-grotesk-latin-700-normal.woff")),
    readFile(join(nm, "inter/files/inter-latin-400-normal.woff")),
    readFile(join(nm, "inter/files/inter-latin-600-normal.woff")),
  ]);
  return [
    { name: "Display", data: sg, weight: 700 as const, style: "normal" as const },
    { name: "Inter", data: inter4, weight: 400 as const, style: "normal" as const },
    { name: "Inter", data: inter6, weight: 600 as const, style: "normal" as const },
  ];
}

export function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect x=".5" y=".5" width="31" height="31" rx="9" fill="#0c1117" stroke="#2a3748" />
      <path d="M9 10l14 3M9 10l5 13M23 13l-9 10" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" opacity=".75" />
      <circle cx="9" cy="10" r="3.2" fill="#22d3ee" />
      <circle cx="23" cy="13" r="3.2" fill="#eef3f8" />
      <circle cx="14" cy="23" r="3.2" fill="#eef3f8" />
    </svg>
  );
}

/** Dotted grid and a cyan glow, the shared backdrop for share images. */
export function Backdrop({ children }: { children: React.ReactNode }) {
  const dots = [];
  for (let y = 11; y < 630; y += 24) for (let x = 11; x < 1200; x += 24) dots.push(<div key={`${x}-${y}`} style={{ position: "absolute", left: x, top: y, width: 2, height: 2, borderRadius: 2, background: "rgba(148,163,184,0.16)" }} />);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: C.bg, color: C.text, fontFamily: "Inter" }}>
      {dots}
      <div style={{ position: "absolute", right: -260, top: -300, width: 900, height: 800, borderRadius: 450, background: "radial-gradient(closest-side, rgba(34,211,238,0.28), rgba(34,211,238,0))" }} />
      {children}
    </div>
  );
}

export function Brand({ size = 52 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Mark size={size} />
      <div style={{ fontFamily: "Display", fontSize: size * 0.62, color: C.text, letterSpacing: -1 }}>RepoAtlas</div>
    </div>
  );
}
