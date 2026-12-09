import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from "pdf-lib";
import { fmt, insights, isEntry } from "./insights";
import type { Graph } from "./types";

/**
 * The Untangle Report: a plain-language PDF about a codebase's health,
 * written so a non-technical client can follow it.
 */

const INK = rgb(0.02, 0.031, 0.043);
const DEPTH = rgb(0.055, 0.102, 0.141);
const CYAN = rgb(0, 0.706, 0.941);
const MUTED = rgb(0.373, 0.439, 0.49);
const SOFT = rgb(0.173, 0.227, 0.275);
const LINE = rgb(0.867, 0.91, 0.933);
const SLATE = rgb(0.949, 0.969, 0.98);
const CORAL = rgb(0.898, 0.282, 0.302);
const AMBER = rgb(0.851, 0.541, 0);
const GREEN = rgb(0.071, 0.631, 0.314);
const WHITE = rgb(1, 1, 1);

const W = 595.28, H = 841.89, M = 48;

/** Standard PDF fonts only know Western characters; swap the rest for safe look-alikes. */
const clean = (s: string) => s
  .replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[·•]/g, "-")
  .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

export interface ReportMeta { title: string; url: string; source: "github" | "upload"; created: string }

type Level = "good" | "watch" | "fix";
const LEVEL = { good: { label: "Good", color: GREEN }, watch: { label: "Watch", color: AMBER }, fix: { label: "Fix", color: CORAL } } as const;

/** A simple, explainable score: start at 100 and take points off for each kind of problem. */
export function healthScore(g: Graph) {
  const ins = insights(g);
  const total = ins.lines || 1;
  const unusedLines = ins.unused.reduce((s, i) => s + g.files[i].n, 0);
  const bigFiles = g.files.filter((f) => f.n > 600 && !isEntry(f.p)).length;
  const loopFiles = ins.inCycle.size;
  const parts = {
    loops: Math.min(25, ins.cycles.length * 4 + loopFiles * 0.5),
    unused: Math.min(20, (unusedLines / total) * 100 * 0.8),
    big: Math.min(20, bigFiles * 2.5),
    broken: Math.min(15, g.broken.length * 1.5),
  };
  const score = Math.max(0, Math.round(100 - parts.loops - parts.unused - parts.big - parts.broken));
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 45 ? "D" : "E";
  const verdict = score >= 90 ? "In great shape. Easy for a new developer to pick up."
    : score >= 75 ? "Healthy, with a few things worth tidying."
    : score >= 60 ? "Workable, but some parts will slow new developers down."
    : score >= 45 ? "Needs attention before adding big new features."
    : "Hard to change safely. Plan a clean-up before new work.";
  return { score, grade, verdict, parts, unusedLines, bigFiles, loopFiles, ins };
}

class Writer {
  doc: PDFDocument; page!: PDFPage; y = 0; reg!: PDFFont; bold!: PDFFont; mono!: PDFFont; pageNo = 0;
  constructor(doc: PDFDocument, private footer: string) { this.doc = doc; }
  async fonts() {
    this.reg = await this.doc.embedFont(StandardFonts.Helvetica);
    this.bold = await this.doc.embedFont(StandardFonts.HelveticaBold);
    this.mono = await this.doc.embedFont(StandardFonts.Courier);
  }
  newPage() {
    this.page = this.doc.addPage([W, H]);
    this.pageNo++;
    this.y = H - M;
    // footer
    this.page.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.6, color: LINE });
    this.text(clean(this.footer), M, 26, 8, this.reg, MUTED);
    const n = `Page ${this.pageNo}`;
    this.text(n, W - M - this.reg.widthOfTextAtSize(n, 8), 26, 8, this.reg, MUTED);
  }
  need(h: number) { if (this.y - h < 60) this.newPage(); }
  text(s: string, x: number, y: number, size: number, font: PDFFont, color = INK) { this.page.drawText(clean(s), { x, y, size, font, color }); }
  wrap(s: string, font: PDFFont, size: number, width: number): string[] {
    const words = clean(s).split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(t, size) > width && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  para(s: string, size = 10.5, color = SOFT, font?: PDFFont, width = W - 2 * M, x = M) {
    const f = font ?? this.reg;
    for (const l of this.wrap(s, f, size, width)) { this.need(size + 5); this.text(l, x, this.y - size, size, f, color); this.y -= size + 5; }
  }
  pill(x: number, y: number, w: number, h: number, color: ReturnType<typeof rgb>, border?: ReturnType<typeof rgb>) {
    const r = Math.min(h / 2, w / 2);
    const path = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    this.page.drawSvgPath(path, { x, y: y + h, color, borderColor: border, borderWidth: border ? 0.8 : 0 });
  }
  heading(s: string, sub?: string) {
    this.need(60);
    this.y -= 10;
    this.text(s, M, this.y - 18, 18, this.bold);
    this.page.drawRectangle({ x: M + this.bold.widthOfTextAtSize(clean(s), 18) + 2, y: this.y - 18, width: 4, height: 4, color: CYAN });
    this.y -= 26;
    if (sub) { this.para(sub, 9.5, MUTED); }
    this.y -= 6;
  }
  /** A table of file rows: path on the left, a small number on the right. */
  rows(items: { path: string; note: string; color?: ReturnType<typeof rgb> }[], empty: string) {
    if (!items.length) { this.para(empty, 10, GREEN); this.y -= 4; return; }
    items.forEach((it, k) => {
      this.need(20);
      if (k % 2 === 0) this.page.drawRectangle({ x: M, y: this.y - 17, width: W - 2 * M, height: 18, color: SLATE });
      let p = clean(it.path);
      const maxW = W - 2 * M - 120;
      while (this.mono.widthOfTextAtSize(p, 8.5) > maxW && p.length > 8) p = "..." + p.slice(4);
      this.text(p, M + 8, this.y - 12, 8.5, this.mono, INK);
      const nw = this.reg.widthOfTextAtSize(clean(it.note), 8.5);
      this.text(it.note, W - M - 8 - nw, this.y - 12, 8.5, this.bold, it.color ?? MUTED);
      this.y -= 18;
    });
    this.y -= 8;
  }
}

export async function buildReport(g: Graph, meta: ReportMeta): Promise<Uint8Array> {
  const h = healthScore(g);
  const { ins } = h;
  const doc = await PDFDocument.create();
  doc.setTitle(`Untangle report: ${meta.title}`);
  doc.setAuthor("Untangle by IBlox");
  doc.setCreator("Untangle (iblox-untangle.vercel.app)");
  const w = new Writer(doc, `Untangle code health report - ${meta.title} - ${meta.url}`);
  await w.fonts();
  w.newPage();
  const p = w.page;

  // ---- cover band ----
  p.drawRectangle({ x: 0, y: H - 118, width: W, height: 118, color: INK });
  p.drawRectangle({ x: 0, y: H - 122, width: W, height: 4, color: CYAN });
  w.text("untangle", M, H - 58, 22, w.bold, WHITE);
  p.drawRectangle({ x: M + w.bold.widthOfTextAtSize("untangle", 22) + 2, y: H - 58, width: 4.5, height: 4.5, color: CYAN });
  w.text("CODE HEALTH REPORT", M, H - 84, 9, w.bold, CYAN);
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  w.text(date, W - M - w.reg.widthOfTextAtSize(date, 9), H - 84, 9, w.reg, rgb(0.75, 0.8, 0.85));
  w.y = H - 150;

  // ---- project ----
  const titleLines = w.wrap(meta.title, w.bold, 24, W - 2 * M);
  for (const l of titleLines) { w.text(l, M, w.y - 24, 24, w.bold); w.y -= 30; }
  const langs = Object.entries(g.languages).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(", ");
  w.para(`${meta.source === "upload" ? "Uploaded project" : "Public project"} - ${langs || "mixed languages"} - interactive map: ${meta.url}`, 9.5, MUTED);
  w.y -= 14;

  // ---- score ----
  const sy = w.y - 96;
  w.pill(M, sy, W - 2 * M, 96, DEPTH);
  w.pill(M + 14, sy + 14, 68, 68, CYAN);
  const gw = w.bold.widthOfTextAtSize(h.grade, 38);
  w.text(h.grade, M + 14 + 34 - gw / 2, sy + 34, 38, w.bold, INK);
  w.text(`${h.score} / 100`, M + 100, sy + 58, 20, w.bold, WHITE);
  w.text("Untangle health score", M + 100, sy + 42, 9, w.reg, rgb(0.7, 0.76, 0.82));
  w.text(h.verdict, M + 100, sy + 22, 10.5, w.bold, CYAN);
  w.y = sy - 18;

  // ---- numbers ----
  const stats: [string, string][] = [[fmt(g.files.length), "code files"], [fmt(Object.values(g.languages).reduce((s, n) => s + n, 0)), "lines of code"], [fmt(g.edges.length), "connections"], [String(g.packages.length), "outside packages"]];
  const cw = (W - 2 * M - 3 * 10) / 4;
  stats.forEach(([v, k], i) => {
    const x = M + i * (cw + 10);
    w.pill(x, w.y - 58, cw, 58, i === 0 ? INK : WHITE, i === 0 ? undefined : LINE);
    w.text(v, x + 18, w.y - 30, 18, w.bold, i === 0 ? WHITE : INK);
    w.text(k, x + 18, w.y - 45, 8.5, w.reg, i === 0 ? rgb(0.75, 0.8, 0.85) : MUTED);
  });
  w.y -= 80;

  // ---- checks at a glance ----
  const lvl = (bad: number, warnAt: number, fixAt: number): Level => (bad >= fixAt ? "fix" : bad >= warnAt ? "watch" : "good");
  const checks: { name: string; level: Level; detail: string }[] = [
    { name: "Import loops", level: lvl(ins.cycles.length, 1, 3), detail: ins.cycles.length ? `${ins.cycles.length} loop${ins.cycles.length > 1 ? "s" : ""}, ${h.loopFiles} files involved` : "None found" },
    { name: "Unused files", level: lvl(ins.unused.length, 3, 15), detail: ins.unused.length ? `${ins.unused.length} file${ins.unused.length > 1 ? "s" : ""}, about ${fmt(h.unusedLines)} lines` : "Every file is used" },
    { name: "Oversized files", level: lvl(h.bigFiles, 1, 5), detail: h.bigFiles ? `${h.bigFiles} file${h.bigFiles > 1 ? "s" : ""} over 600 lines` : "None over 600 lines" },
    { name: "Broken imports", level: lvl(g.broken.length, 1, 5), detail: g.broken.length ? `${g.broken.length} import${g.broken.length > 1 ? "s" : ""} point nowhere` : "None found" },
  ];
  w.heading("Checks at a glance");
  w.y += 6;
  checks.forEach((c) => {
    w.need(30);
    w.pill(M, w.y - 26, W - 2 * M, 26, WHITE, LINE);
    w.text(c.name, M + 14, w.y - 17, 10.5, w.bold);
    w.text(c.detail, M + 160, w.y - 17, 9.5, w.reg, SOFT);
    const L = LEVEL[c.level];
    const lw = w.bold.widthOfTextAtSize(L.label, 9) + 20;
    w.pill(W - M - lw - 6, w.y - 21, lw, 16, L.color);
    w.text(L.label, W - M - lw - 6 + 10, w.y - 16, 9, w.bold, WHITE);
    w.y -= 32;
  });

  // ---- what to fix first ----
  const fixes: { title: string; why: string }[] = [];
  if (ins.cycles.length) {
    const c = ins.cycles[0];
    fixes.push({ title: `Break the import loop${ins.cycles.length > 1 ? `s (${ins.cycles.length} found)` : ""}`, why: `Files that import each other in a circle, like ${c.slice(0, 3).map((i) => g.files[i].p.split("/").pop()).join(", ")}${c.length > 3 ? ` and ${c.length - 3} more` : ""}, are hard to change without breaking something. Move the shared parts into one separate file both can use.` });
  }
  const big = ins.biggest.filter((i) => g.files[i].n > 600 && !isEntry(g.files[i].p));
  if (big.length) fixes.push({ title: `Split the largest file${big.length > 1 ? "s" : ""}`, why: `${g.files[big[0]].p} has ${fmt(g.files[big[0]].n)} lines. Very long files usually do several jobs at once; splitting them makes bugs easier to find.` });
  if (ins.unused.length) fixes.push({ title: `Review ${ins.unused.length} file${ins.unused.length > 1 ? "s" : ""} nothing uses`, why: `About ${fmt(h.unusedLines)} lines of code are not imported anywhere. If they are truly unused, deleting them makes the project smaller and easier to understand. Check each one first.` });
  if (g.broken.length) fixes.push({ title: `Fix ${g.broken.length} broken import${g.broken.length > 1 ? "s" : ""}`, why: `Some files point at files that don't exist. Some may be created during the build, but others are mistakes that can crash the app.` });
  if (ins.core[0] !== undefined && ins.inDeg[ins.core[0]] >= 8) fixes.push({ title: "Protect the core files with tests", why: `${g.files[ins.core[0]].p} is used by ${ins.inDeg[ins.core[0]]} other files. A mistake there spreads everywhere, so it deserves automated tests and careful review.` });
  if (!fixes.length) fixes.push({ title: "Nothing urgent", why: "No loops, broken imports, unused files or oversized files were found. Keep it this way by checking new changes against the map." });

  w.heading("What to fix first", "In order of importance. Each item explains why it matters.");
  fixes.slice(0, 5).forEach((f, i) => {
    const body = w.wrap(f.why, w.reg, 9.5, W - 2 * M - 46);
    w.need(22 + body.length * 13);
    w.pill(M, w.y - 22, 22, 22, i === 0 ? CYAN : SLATE);
    const n = String(i + 1);
    w.text(n, M + 11 - w.bold.widthOfTextAtSize(n, 10) / 2, w.y - 15, 10, w.bold, INK);
    w.text(f.title, M + 34, w.y - 15, 11.5, w.bold);
    w.y -= 26;
    for (const l of body) { w.text(l, M + 34, w.y - 9.5, 9.5, w.reg, SOFT); w.y -= 13; }
    w.y -= 8;
  });

  // ---- details ----
  w.heading("Core files", "The files the rest of the project depends on most. A new developer should read these first.");
  w.rows(ins.core.slice(0, 10).map((i) => ({ path: g.files[i].p, note: `used by ${ins.inDeg[i]}` })), "No file is shared by others yet.");

  w.heading("Possibly unused files", "Nothing imports these. Entry points such as pages, tests and config files are left out, but check each one before deleting.");
  w.rows(ins.unused.slice(0, 30).map((i) => ({ path: g.files[i].p, note: `${fmt(g.files[i].n)} lines`, color: CORAL })), "Every file is used somewhere. Nice.");
  if (ins.unused.length > 30) { w.para(`...and ${ins.unused.length - 30} more. The full list is on the interactive map.`, 9, MUTED); w.y -= 6; }

  w.heading("Import loops", "Groups of files that import each other in a circle.");
  if (!ins.cycles.length) { w.para("No loops found.", 10, GREEN); w.y -= 4; }
  ins.cycles.slice(0, 6).forEach((c, k) => {
    w.need(30);
    w.para(`Loop ${k + 1}: ${c.length} files`, 10, AMBER, w.bold);
    w.rows(c.slice(0, 6).map((i) => ({ path: g.files[i].p, note: `${fmt(g.files[i].n)} lines` })), "");
  });

  w.heading("Biggest files", "Long files are often doing too many jobs at once.");
  w.rows(ins.biggest.slice(0, 8).map((i) => ({ path: g.files[i].p, note: `${fmt(g.files[i].n)} lines`, color: g.files[i].n > 600 ? AMBER : MUTED })), "");

  if (g.broken.length) {
    w.heading("Broken imports", "Each line shows a file and the import that points at something missing.");
    w.rows(g.broken.slice(0, 15).map(([i, s]) => ({ path: g.files[i]?.p ?? "?", note: s.length > 22 ? s.slice(0, 21) + "..." : s, color: CORAL })), "");
  }

  // ---- folders + languages + packages ----
  const folders = new Map<string, { files: number; lines: number }>();
  for (const f of g.files) {
    const parts = f.p.split("/");
    const key = parts.length > 2 ? parts.slice(0, 2).join("/") : parts.length === 2 ? parts[0] : "(root files)";
    const v = folders.get(key) ?? { files: 0, lines: 0 };
    v.files++; v.lines += f.n; folders.set(key, v);
  }
  const top = [...folders.entries()].sort((a, b) => b[1].lines - a[1].lines).slice(0, 10);
  const maxLines = Math.max(1, ...top.map(([, v]) => v.lines));
  w.heading("Where the code lives", "The largest folders by lines of code.");
  top.forEach(([name, v]) => {
    w.need(22);
    let n = clean(name);
    while (w.mono.widthOfTextAtSize(n, 8.5) > 150 && n.length > 6) n = "..." + n.slice(4);
    w.text(n, M, w.y - 12, 8.5, w.mono, INK);
    const bw = Math.max(6, ((W - 2 * M - 250) * v.lines) / maxLines);
    w.pill(M + 160, w.y - 15, W - 2 * M - 250, 10, SLATE);
    w.pill(M + 160, w.y - 15, bw, 10, CYAN);
    const label = `${v.files} files - ${fmt(v.lines)} lines`;
    w.text(label, W - M - w.reg.widthOfTextAtSize(label, 8.5), w.y - 13, 8.5, w.reg, MUTED);
    w.y -= 20;
  });
  w.y -= 6;

  const ltotal = Object.values(g.languages).reduce((s, n) => s + n, 0) || 1;
  w.heading("Languages");
  w.para(Object.entries(g.languages).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ${Math.round((n / ltotal) * 100)}%`).join("   "), 10, SOFT);
  w.y -= 4;
  if (g.packages.length) {
    w.heading("Outside packages", "Libraries the code depends on, and how many files use each.");
    w.para(g.packages.slice(0, 24).map(([k, n]) => `${k} (${n})`).join(",  "), 9.5, SOFT);
    w.y -= 4;
  }

  // ---- how to read ----
  w.heading("How to read this report");
  w.para("Untangle reads every JavaScript, TypeScript and Python file and follows its import lines, the lines at the top of a file that say which other files it uses. Each import becomes a connection on the map. No AI is involved, so the same code always gives the same result.", 9.5);
  w.y -= 4;
  w.para("The health score starts at 100. Points come off for import loops (up to 25), unused code (up to 20), files over 600 lines (up to 20) and broken imports (up to 15). It measures how easy the code is to understand and change, not whether the product works.", 9.5);
  w.y -= 4;
  w.para(`"Possibly unused" means no other file imports it. Files a framework loads on its own, like pages or config files, are left out, but always double-check before deleting anything.`, 9.5);
  w.y -= 4;
  w.para(`Explore the full interactive map at ${meta.url}`, 9.5, CYAN, w.bold);
  if (g.truncated) { w.y -= 4; w.para("This is a very large project, so only its biggest parts were included.", 9, MUTED); }

  return doc.save();
}
