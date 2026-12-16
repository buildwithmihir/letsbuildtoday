export default function PanelLoading() {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-6xl">
      <div className="h-4 w-28 animate-pulse rounded-full bg-line" />
      <div className="mt-5 h-12 w-2/3 animate-pulse rounded-2xl bg-line" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-[1.5rem] bg-line/70" />
        ))}
      </div>
      <div className="mt-6 h-64 animate-pulse rounded-[1.5rem] bg-line/70" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}