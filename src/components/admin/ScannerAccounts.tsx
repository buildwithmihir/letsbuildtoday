"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ScannerRow = {
  id: string;
  name: string;
  email: string;
  active: boolean;
};
export type ScannerResult = { ok: boolean; error?: string; password?: string };

type Props = {
  rows: ScannerRow[];
  create: (input: {
    fullName: string;
    email: string;
  }) => Promise<ScannerResult>;
  setActive: (id: string, active: boolean) => Promise<ScannerResult>;
  reset: (id: string) => Promise<ScannerResult>;
};

type Shown = { title: string; email: string; password: string };

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

export default function ScannerAccounts({
  rows,
  create,
  setActive,
  reset,
}: Props) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);
  const [copied, setCopied] = useState(false);
  const [rowBusy, setRowBusy] = useState("");
  const [confirmReset, setConfirmReset] = useState("");

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard not available: the password is still visible on screen
    }
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setShown(null);
    try {
      const res = await create({ fullName, email });
      if (res.ok && res.password) {
        setShown({
          title: "Scanner account created",
          email: email.trim().toLowerCase(),
          password: res.password,
        });
        setFullName("");
        setEmail("");
        router.refresh();
      } else {
        setError(res.error ?? "Could not create the account.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const toggle = async (row: ScannerRow) => {
    if (rowBusy) return;
    setRowBusy(row.id);
    setError("");
    try {
      const res = await setActive(row.id, !row.active);
      if (res.ok) router.refresh();
      else setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setRowBusy("");
  };

  const doReset = async (row: ScannerRow) => {
    if (rowBusy) return;
    setRowBusy(row.id);
    setError("");
    setShown(null);
    try {
      const res = await reset(row.id);
      if (res.ok && res.password) {
        setShown({
          title: "New password set",
          email: row.email,
          password: res.password,
        });
      } else {
        setError(res.error ?? "Could not reset the password.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setConfirmReset("");
    setRowBusy("");
  };

  return (
    <div className="mt-8 space-y-8">
      {shown && (
        <div
          role="status"
          className="rounded-[1.5rem] border border-emerald-300 bg-emerald-50 p-6"
        >
          <p className="font-heading text-lg font-extrabold text-emerald-900">
            {shown.title}
          </p>
          <p className="mt-1 text-sm text-emerald-900">
            Give these details to the volunteer privately.{" "}
            <strong>The password is shown only once</strong> (you can set a new
            one anytime).
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Email
              </dt>
              <dd className="mt-1 break-all font-semibold">{shown.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Password
              </dt>
              <dd className="mt-1 flex items-center gap-3">
                <span className="rounded-lg bg-white px-3 py-1.5 font-mono text-base font-extrabold tracking-wider">
                  {shown.password}
                </span>
                <button
                  type="button"
                  onClick={() => copy(shown.password)}
                  className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => setShown(null)}
            className="mt-4 text-sm font-bold text-emerald-900 underline underline-offset-2"
          >
            I have saved it, hide this
          </button>
        </div>
      )}

      <form
        onSubmit={onCreate}
        className="rounded-[1.5rem] border border-line bg-card p-6"
      >
        <h2 className="font-heading text-xl font-extrabold">
          Add a volunteer scanner
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="sc-name" className="mb-2 block text-sm font-bold">
              Full name
            </label>
            <input
              id="sc-name"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="sc-email" className="mb-2 block text-sm font-bold">
              Email address (used to sign in)
            </label>
            <input
              id="sc-email"
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={control}
            />
          </div>
        </div>
        <p className="mt-4 text-sm text-muted">
          A scanner can only open the scan page. They cannot see any
          application, message or other admin data. A random password is
          created.
        </p>
        {error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || fullName.trim().length < 2 || !email}
          className="mt-5 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
        {rows.length === 0 ? (
          <p className="px-6 py-12 text-center text-muted">
            No volunteer scanners yet.
          </p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                <th className="px-5 py-3.5 font-bold">Volunteer</th>
                <th className="px-5 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-line/60 last:border-0"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-bold">{r.name}</p>
                    <p className="text-muted">{r.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        r.active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-foreground/10 text-foreground/60"
                      }`}
                    >
                      {r.active ? "Active" : "Deactivated"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {confirmReset === r.id ? (
                        <>
                          <button
                            type="button"
                            disabled={rowBusy === r.id}
                            onClick={() => doReset(r)}
                            className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                          >
                            {rowBusy === r.id
                              ? "Saving…"
                              : "Yes, set new password"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset("")}
                            className="rounded-full border border-line px-4 py-1.5 text-sm font-bold"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(r.id)}
                            className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                          >
                            New password
                          </button>
                          <button
                            type="button"
                            disabled={rowBusy === r.id}
                            onClick={() => toggle(r)}
                            className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand disabled:opacity-50"
                          >
                            {r.active ? "Deactivate" : "Activate"}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
