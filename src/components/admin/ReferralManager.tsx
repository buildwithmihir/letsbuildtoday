"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type CreateInput = { name: string; chapterId: string; code: string };
export type ReferralRow = {
  id: string;
  code: string;
  name: string;
  chapter: string;
  active: boolean;
  registrations: number;
  createdAt: string;
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function ReferralManager({
  chapters,
  rows,
  createCode,
  setActive,
}: {
  chapters: { id: string; name: string }[];
  rows: ReferralRow[];
  createCode: (input: CreateInput) => Promise<ActionResult & { code?: string }>;
  setActive: (id: string, active: boolean) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? "");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [copied, setCopied] = useState("");
  const [rowBusy, setRowBusy] = useState("");
  const [rowError, setRowError] = useState("");

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      // clipboard not available: the code is still visible on screen
    }
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setCreated("");
    try {
      const res = await createCode({ name, chapterId, code: custom });
      if (res.ok && res.code) {
        setCreated(res.code);
        setName("");
        setCustom("");
        router.refresh();
      } else {
        setError(res.error ?? "Could not create the code.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const toggle = async (row: ReferralRow) => {
    if (rowBusy) return;
    setRowBusy(row.id);
    setRowError("");
    try {
      const res = await setActive(row.id, !row.active);
      if (res.ok) router.refresh();
      else setRowError(res.error ?? "Could not save.");
    } catch {
      setRowError("Network problem. Please try again.");
    }
    setRowBusy("");
  };

  if (chapters.length === 0) {
    return (
      <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
        <p className="font-heading text-xl font-bold">No chapters to manage yet.</p>
        <p className="mt-2 text-muted">
          You can create referral codes for the chapters you manage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Create */}
      <form
        onSubmit={onCreate}
        className="rounded-[1.5rem] border border-line bg-card p-6"
      >
        <h2 className="font-heading text-xl font-extrabold">Create a code</h2>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="ca-name" className="mb-2 block text-sm font-bold">
              Ambassador name
            </label>
            <input
              id="ca-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="ca-chapter" className="mb-2 block text-sm font-bold">
              Chapter
            </label>
            <select
              id="ca-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={control}
            >
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ca-code" className="mb-2 block text-sm font-bold">
              Custom code (optional)
            </label>
            <input
              id="ca-code"
              value={custom}
              maxLength={20}
              placeholder="Leave empty to auto-generate"
              onChange={(e) => setCustom(e.target.value.toUpperCase())}
              aria-describedby="ca-code-help"
              className={control}
            />
          </div>
        </div>
        <p id="ca-code-help" className="mt-2 text-sm text-muted">
          Letters, numbers and dashes, 4 to 20 characters, for example PATNA-RIYA.
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        {created && (
          <p
            role="status"
            className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
          >
            Code created:
            <span className="font-mono text-base font-extrabold tracking-wider">
              {created}
            </span>
            <button
              type="button"
              onClick={() => copy(created)}
              className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold"
            >
              {copied === created ? "Copied" : "Copy"}
            </button>
          </p>
        )}

        <button
          type="submit"
          disabled={busy || name.trim().length < 2 || !chapterId}
          className="mt-5 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create code"}
        </button>
      </form>

      {/* List */}
      {rowError && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {rowError}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-14 text-center">
          <p className="font-heading text-xl font-bold">No referral codes yet.</p>
          <p className="mt-2 text-muted">
            Create the first code above and share it with a Campus Ambassador.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                <th className="px-5 py-3.5 font-bold">Code</th>
                <th className="px-5 py-3.5 font-bold">Ambassador</th>
                <th className="px-5 py-3.5 font-bold">Chapter</th>
                <th className="px-5 py-3.5 text-right font-bold">Registrations</th>
                <th className="px-5 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5 font-bold">Created</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-line/60 last:border-0 hover:bg-foreground/[0.03]"
                >
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-sm font-extrabold tracking-wider">
                      {row.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(row.code)}
                      aria-label={`Copy code ${row.code}`}
                      className="ml-2 rounded-full border border-line px-2.5 py-0.5 text-xs font-bold hover:border-brand hover:text-brand"
                    >
                      {copied === row.code ? "Copied" : "Copy"}
                    </button>
                  </td>
                  <td className="px-5 py-3.5 font-semibold">{row.name}</td>
                  <td className="px-5 py-3.5">{row.chapter}</td>
                  <td className="px-5 py-3.5 text-right font-heading text-lg font-extrabold">
                    {row.registrations}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        row.active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-foreground/10 text-foreground/60"
                      }`}
                    >
                      {row.active ? "Active" : "Stopped"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-muted">{date(row.createdAt)}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      disabled={rowBusy === row.id}
                      onClick={() => toggle(row)}
                      className="rounded-full border border-line px-4 py-1.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:opacity-50"
                    >
                      {rowBusy === row.id
                        ? "Saving…"
                        : row.active
                          ? "Stop"
                          : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}