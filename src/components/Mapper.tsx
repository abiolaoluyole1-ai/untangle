"use client";

import { ArrowRight, FileArchive, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const STEPS = ["Downloading the code from GitHub", "Opening every file", "Tracing the imports", "Finding dead code and loops", "Drawing your map"];
const EXAMPLES = ["expressjs/express", "pmndrs/zustand", "pallets/flask", "vercel/swr"];

export default function Mapper({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<null | "github" | "zip">(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!busy) return;
    setStep(busy === "zip" ? 1 : 0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(t);
  }, [busy]);

  async function mapRepo(value: string) {
    if (busy) return;
    setError(null);
    if (!value.trim()) { setError("Paste a GitHub link first, like github.com/expressjs/express."); return; }
    setBusy("github");
    try {
      const r = await fetch("/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: value }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.id) throw new Error(j.error || "Something went wrong. Try again.");
      router.push(`/m/${j.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(null);
    }
  }

  async function mapZip(file: File) {
    if (busy) return;
    setError(null);
    if (!/\.zip$/i.test(file.name)) { setError("That isn't a .zip file. Zip your project folder and drop it here."); return; }
    if (file.size > 60_000_000) { setError("That zip is over 60 MB. Zip just your source folder (leave out node_modules)."); return; }
    setBusy("zip");
    try {
      await new Promise((r) => setTimeout(r, 60)); // let the progress show before the heavy work
      const [{ filesFromZip }, { analyze }] = await Promise.all([import("@/lib/collect"), import("@/lib/analyze")]);
      const { files, truncated } = filesFromZip(new Uint8Array(await file.arrayBuffer()));
      const graph = analyze(files, truncated);
      if (!graph.files.length) throw new Error("We didn't find any JavaScript, TypeScript or Python files in that zip.");
      const r = await fetch("/api/maps", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: file.name, graph }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.id) throw new Error(j.error || "Couldn't save the map. Try again.");
      router.push(`/m/${j.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that zip.");
      setBusy(null);
    }
  }

  // drop a zip anywhere on the page
  useEffect(() => {
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); setDragging(true); } };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer?.files?.[0]; if (f) mapZip(f); };
    window.addEventListener("dragover", over); window.addEventListener("dragleave", leave); window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop); };
  });

  return (
    <div className="w-full">
      <form onSubmit={(e) => { e.preventDefault(); mapRepo(url); }} className="flex items-center gap-2 bg-white border border-line rounded-full p-2 pl-3 shadow-[0_24px_48px_-24px_rgba(14,26,36,.45)] focus-within:border-ink">
        <span className="hidden sm:inline pl-3 font-mono text-[15px] text-muted">github.com/</span>
        <label htmlFor="repo" className="sr-only">GitHub repo link</label>
        <input id="repo" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="owner/repo" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="url"
          className="input flex-1 min-w-0 px-3 sm:px-0.5 py-2 text-[16px]" disabled={!!busy} />
        <button className="btn btn-dark shrink-0" disabled={!!busy}>{busy === "github" ? <Loader2 size={18} className="spin" /> : <>Map it <ArrowRight size={17} /></>}</button>
      </form>

      {busy ? (
        <div className="mt-4 card !rounded-3xl p-5 rise" role="status" aria-live="polite">
          <ol className="space-y-1.5">
            {STEPS.map((s, i) => (busy === "zip" && i === 0 ? null : (
              <li key={s} className={`flex items-center gap-2.5 text-sm ${i < step ? "text-soft" : i === step ? "text-ink font-semibold" : "text-muted/60"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${i < step ? "bg-green" : i === step ? "bg-cyan" : "bg-line-2"}`} />{s}{i === step && <Loader2 size={13} className="spin text-cyan" />}
              </li>
            )))}
          </ol>
          <p className="mt-3 text-xs text-muted">Big repos can take up to half a minute.</p>
        </div>
      ) : (
        <>
          {error && <p role="alert" className={`mt-3 text-sm ${dark ? "text-[#ff9a9d]" : "text-coral"}`}>{error}</p>}
          {!compact && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className="label">Try</span>
              {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => { setUrl(e); mapRepo(e); }} className="chip">{e}</button>)}
            </div>
          )}
          <p className={`mt-4 text-sm leading-relaxed ${dark ? "text-white/65" : "text-muted"}`}>
            <button type="button" onClick={() => fileRef.current?.click()} className={`inline-flex items-center gap-1.5 font-semibold underline decoration-cyan decoration-2 underline-offset-4 align-middle ${dark ? "text-white" : "text-ink"}`}><FileArchive size={16} /> Upload a .zip</button>{" "}
            or drop one anywhere on this page. It&apos;s read in your browser, never uploaded.
          </p>
          <input ref={fileRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) mapZip(f); e.target.value = ""; }} />
        </>
      )}

      {dragging && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-white/85 backdrop-blur-sm pointer-events-none">
          <div className="card-hi px-10 py-12 text-center border-dashed !border-2 !border-cyan">
            <FileArchive size={40} className="mx-auto text-cyan" />
            <p className="mt-4 text-2xl font-extrabold tracking-tight">Drop your .zip to map it</p>
            <p className="mt-1 text-muted text-sm">It stays on your device. Only the map is saved.</p>
          </div>
        </div>
      )}
    </div>
  );
}
