"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type RegRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  organisation: string;
  age: number | null;
  guardian: string;
  notes: string;
  status: string;
  createdAt: string;
};

const STATUS_STYLE: Record<string, string> = {
  registered: "bg-sky-100 text-sky-800",
  attended: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-foreground/10 text-foreground/70",
};

export default function RegistrationsTable({
  rows: initial,
  statuses,
  setStatus,
}: {
  rows: RegRow[];
  statuses: { value: string; label: string }[];
  setStatus: (id: string, status: string) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const change = async (row: RegRow, status: string) => {
    if (busyId || status === row.status) return;
    setBusyId(row.id);
    setError("");
    try {
      const res = await setStatus(row.id, status);
      if (res.ok) {
        setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status } : r)));
        router.refresh();
      } else {
        setError(res.error ?? "Could not save.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusyId("");
  };

  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>
      )}
      <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="px-5 py-3.5 font-bold">Registration</th>
              <th className="px-5 py-3.5 font-bold">Person</th>
              <th className="px-5 py-3.5 font-bold">Contact</th>
              <th className="px-5 py-3.5 font-bold">Details</th>
              <th className="px-5 py-3.5 font-bold">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line/60 align-top last:border-0">
                <td className="px-5 py-3.5">
                  <p className="font-mono text-xs font-bold">{r.code}</p>
                  <p className="mt-1 text-xs text-muted">{r.createdAt}</p>
                </td>
                <td className="px-5 py-3.5">
                  <p className="font-bold">{r.name}</p>
                  {r.age !== null && <p className="text-muted">Age {r.age}</p>}
                  {r.guardian && (
                    <p className="mt-1 rounded-lg bg-brand/10 px-2 py-1 text-xs font-semibold">
                      Guardian: {r.guardian}
                    </p>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <a href={`mailto:${r.email}`} className="break-all text-brand underline-offset-2 hover:underline">
                    {r.email}
                  </a>
                  <p className="text-muted">{r.phone}</p>
                </td>
                <td className="px-5 py-3.5 text-muted">
                  {r.city && <p>{r.city}</p>}
                  {r.organisation && <p>{r.organisation}</p>}
                  {r.notes && <p className="mt-1 italic">&ldquo;{r.notes}&rdquo;</p>}
                </td>
                <td className="px-5 py-3.5">
                  <label htmlFor={`st-${r.id}`} className="sr-only">
                    Status of {r.name}
                  </label>
                  <select
                    id={`st-${r.id}`}
                    value={r.status}
                    disabled={busyId === r.id}
                    onChange={(e) => change(r, e.target.value)}
                    className={`rounded-full border-0 px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-brand disabled:opacity-60 ${
                      STATUS_STYLE[r.status] ?? "bg-line"
                    }`}
                  >
                    {statuses.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}