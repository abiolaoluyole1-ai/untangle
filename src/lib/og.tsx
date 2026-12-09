import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };
export const C = { ink: "#05080b", depth: "#0e1a24", cyan: "#00b4f0", white: "#ffffff", line: "#dde8ee", slate: "#f2f7fa", soft: "#2c3a46", muted: "#5f707d", coral: "#e5484d", amber: "#d98a00" };

export async function ogFonts() {
  const nm = join(process.cwd(), "node_modules/@fontsource");
  const [inter8, inter4, inter6] = await Promise.all([
    readFile(join(nm, "inter/files/inter-latin-800-normal.woff")),
    readFile(join(nm, "inter/files/inter-latin-400-normal.woff")),
    readFile(join(nm, "inter/files/inter-latin-600-normal.woff")),
  ]);
  return [
    { name: "Inter", data: inter8, weight: 800 as const, style: "normal" as const },
    { name: "Inter", data: inter4, weight: 400 as const, style: "normal" as const },
    { name: "Inter", data: inter6, weight: 600 as const, style: "normal" as const },
  ];
}

export function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="10" fill="#05080b" />
      <path d="M9 10l14 3M9 10l5 13M23 13l-9 10" stroke="#00b4f0" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="10" r="3.2" fill="#00b4f0" />
      <circle cx="23" cy="13" r="3.2" fill="#ffffff" />
      <circle cx="14" cy="23" r="3.2" fill="#ffffff" />
    </svg>
  );
}

/** Soft white-to-cyan paper, the shared backdrop for share images. */
export function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "linear-gradient(180deg, #ffffff 0%, #eef8fc 55%, #d6f0fb 100%)", color: C.ink, fontFamily: "Inter" }}>
      {children}
    </div>
  );
}

export function Brand({ size = 52 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Mark size={size} />
      <div style={{ display: "flex", alignItems: "flex-end", fontFamily: "Inter", fontWeight: 800, fontSize: size * 0.62, color: C.ink, letterSpacing: -1.5 }}>untangle<div style={{ width: size * 0.12, height: size * 0.12, background: C.cyan, marginLeft: 2, marginBottom: size * 0.12 }} /></div>
    </div>
  );
}
