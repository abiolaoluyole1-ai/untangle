import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-lg px-5 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h-display text-4xl mt-3">We couldn&apos;t find that map</h1>
      <p className="mt-3 text-muted">The link may be wrong, or the map was never made.</p>
      <Link href="/" className="btn btn-cyan mt-8">Map a repo</Link>
    </section>
  );
}
