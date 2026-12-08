export default function Loading() {
  return (
    <div className="mx-auto max-w-[1600px] px-5 lg:px-8 py-7">
      <div className="h-4 w-24 rounded bg-slate animate-pulse" />
      <div className="mt-3 h-9 w-72 rounded-lg bg-slate animate-pulse" />
      <div className="mt-6 grid lg:grid-cols-[1fr_380px] gap-4">
        <div className="card-hi h-[62vh] lg:h-[calc(100vh-260px)] grid place-items-center text-muted text-sm">Drawing the map…</div>
        <div className="card h-[400px] hidden lg:block" />
      </div>
    </div>
  );
}
