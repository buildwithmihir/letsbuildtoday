"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type Summary = { key: string; label: string; n: number };
export type ExportResult = {
  ok: boolean;
  error?: string;
  json?: string;
  filename?: string;
};
export type DeleteResult = {
  ok: boolean;
  error?: string;
  deleted?: Record<string, number>;
};

export default function PrivacyTool({
  email,
  summary,
  exportData,
  deleteAll,
}: {
  email: string;
  summary: Summary[];
  exportData: (email: string) => Promise<ExportResult>;
  deleteAll: (email: string) => Promise<DeleteResult>;
}) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const total = summary.reduce((n, s) => n + s.n, 0);
  const matches = typed.trim().toLowerCase() === email;

  const onExport = async () => {
    if (busy) return;
    setBusy("export");
    setMsg(null);
    try {
      const res = await exportData(email);
      if (res.ok && res.json) {
        const blob = new Blob([res.json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.filename ?? "data-export.json";
        a.click();
        URL.revokeObjectURL(url);
        setMsg({ ok: true, text: "The file was downloaded." });
      } else {
        setMsg({ ok: false, text: res.error ?? "Could not export." });
      }
    } catch {
      setMsg({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy("");
  };

  const onDelete = async () => {
    if (busy || !matches) return;
    setBusy("delete");
    setMsg(null);
    try {
      const res = await deleteAll(email);
      if (res.ok) {
        const parts = Object.entries(res.deleted ?? {})
          .filter(([, n]) => n > 0)
          .map(([k, n]) => `${k}: ${n}`)
          .join(", ");
        setMsg({
          ok: true,
          text: `Deleted. ${parts || "Nothing was left to delete."}`,
        });
        setTyped("");
        router.refresh();
      } else {
        setMsg({ ok: false, text: res.error ?? "Could not delete." });
      }
    } catch {
      setMsg({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy("");
  };

  return (
    <div className="mt-8 space-y-6">
      <section className="rounded-[1.5rem] border border-line bg-card p-6">
        <h2 className="font-heading text-xl font-extrabold">
          What we hold for <span className="break-all text-brand">{email}</span>
        </h2>
        <ul className="mt-4 divide-y divide-line">
          {summary.map((s) => (
            <li
              key={s.key}
              className="flex items-center justify-between gap-3 py-3"
            >
              <span className="font-semibold">{s.label}</span>
              <span
                className={`font-heading text-2xl font-extrabold ${
                  s.n > 0 ? "text-brand" : "text-foreground/30"
                }`}
              >
                {s.n}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Parent or guardian details written inside an application are not
          searched here. They are removed together with that application.
        </p>
      </section>

      {total === 0 ? (
        <p className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-10 text-center text-muted">
          Nothing is stored for this email address.
        </p>
      ) : (
        <>
          <section className="rounded-[1.5rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">
              1. Give the person a copy
            </h2>
            <p className="mt-1 text-sm text-muted">
              Downloads everything we hold for this email as one file. Send it
              to the person only after you have checked who is asking.
            </p>
            <button
              type="button"
              onClick={onExport}
              disabled={!!busy}
              className="mt-4 rounded-full border border-line px-6 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:opacity-50"
            >
              {busy === "export" ? "Preparing…" : "Download the data (JSON)"}
            </button>
          </section>

          <section className="rounded-[1.5rem] border border-red-200 bg-red-50 p-6">
            <h2 className="font-heading text-xl font-extrabold text-red-800">
              2. Delete everything
            </h2>
            <p className="mt-1 text-sm text-red-900">
              This removes all the records above and the files attached to them.
              It cannot be undone. A problem or idea that was published on the
              website disappears from it too.
            </p>
            <label
              htmlFor="confirm"
              className="mt-4 block text-sm font-bold text-red-900"
            >
              Type the email address to confirm
            </label>
            <input
              id="confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              placeholder={email}
              className="mt-2 w-full rounded-xl border border-red-300 bg-white px-4 py-2.5 text-[15px] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-200"
            />
            <button
              type="button"
              onClick={onDelete}
              disabled={!matches || !!busy}
              className="mt-4 rounded-full bg-red-600 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "delete"
                ? "Deleting…"
                : "Delete all data for this email"}
            </button>
          </section>
        </>
      )}

      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
