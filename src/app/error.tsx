"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // the real details stay in the server logs and the browser console,
    // visitors only see a friendly message
    console.error(error);
  }, [error]);

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden px-5 py-16 sm:px-8 lg:px-12">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-sun/90"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-8 h-[18rem] w-[18rem] rounded-full bg-brand"
      />

      <div className="relative z-10 mx-auto w-full max-w-3xl">
        <p className="eyebrow text-brand">Something went wrong</p>
        <h1 className="mt-5 font-heading text-[clamp(2.6rem,7vw,5.6rem)] font-extrabold leading-[0.95] tracking-[-0.045em]">
          We hit a bump.
        </h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed text-muted sm:text-xl">
          This page could not load. It is not your fault. Please try again, and
          if it keeps happening, let us know.
        </p>
        {error.digest && (
          <p className="mt-4 text-sm font-semibold text-muted">
            Reference: <span className="font-mono">{error.digest}</span>
          </p>
        )}

        <div className="mt-9 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-brand px-7 py-3.5 text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(226,89,15,0.7)] transition-colors hover:bg-brand-dark"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-full border border-foreground/80 px-7 py-3.5 text-[15px] font-bold transition-colors hover:bg-foreground hover:text-background"
          >
            Go to the home page
          </a>
        </div>
      </div>
    </main>
  );
}