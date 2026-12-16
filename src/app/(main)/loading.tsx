export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] items-center justify-center px-5 pt-36"
    >
      <div className="flex flex-col items-center gap-4">
        <span
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-brand"
        />
        <p className="text-sm font-bold text-muted">Loading…</p>
      </div>
    </div>
  );
}