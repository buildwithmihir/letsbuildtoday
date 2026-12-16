"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#faf6f1",
          color: "#0f383a",
          fontFamily: "Arial, Helvetica, sans-serif",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 520 }}>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.3em",
              textTransform: "uppercase",
              color: "#e2590f",
            }}
          >
            Something went wrong
          </p>
          <h1 style={{ margin: "16px 0", fontSize: 40, lineHeight: 1.05 }}>
            The website hit a problem.
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 18,
              lineHeight: 1.6,
              color: "#4f6061",
            }}
          >
            It is not your fault. Please try again in a moment.
          </p>
          {error.digest && (
            <p style={{ marginTop: 16, fontSize: 14, color: "#4f6061" }}>
              Reference: <code>{error.digest}</code>
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 28,
              border: 0,
              borderRadius: 999,
              background: "#e2590f",
              color: "#fff",
              fontSize: 15,
              fontWeight: 700,
              padding: "14px 28px",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
