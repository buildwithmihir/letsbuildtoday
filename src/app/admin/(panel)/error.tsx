"use client";

import { useEffect } from "react";

export default function PanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // the real details stay in the server logs and the browser console
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl rounded-[1.5rem] border border-red-200 bg-red-50 p-8">
      <p className="eyebrow text-red-700">Something went wrong</p>
      <h1 className="mt-3 font-heading text-3xl font-extrabold text-red-900">
        This page could not load.
      </h1>
      <p className="mt-3 text-red-900">
        Try again. If it keeps happening, open <strong>System check</strong> in the
        menu to see what is not connected, and send the reference below to the developer.
      </p>
      {error.digest && (
        <p className="mt-3 text-sm font-semibold text-red-800">
          Reference: <span className="font-mono">{error.digest}</span>
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
      >
        Try again
      </button>
    </div>
  );
}