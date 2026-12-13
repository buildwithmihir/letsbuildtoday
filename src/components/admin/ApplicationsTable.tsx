"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type AppRow = {
  id: string;
  code: string;
  status: string;
  fullName: string;
  email: string;
  phone: string;
  chapter: string;
  referral: string | null;
  remarks: string;
  createdAt: string;
  reviewedAt: string | null;
  data: Record<string, unknown>;
};

type FieldLabel = { name: string; label: string };
type Status = "pending" | "shortlisted" | "approved" | "rejected";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  shortlisted: "bg-sky-100 text-sky-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "-";

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "-";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "-";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

function Chip({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
        STATUS_STYLE[status] ?? "bg-line"
      }`}
    >
      {status}
    </span>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-[15px] font-semibold">
        {value}
      </dd>
    </div>
  );
}

export default function ApplicationsTable({
  rows: initial,
  fields,
}: {
  rows: AppRow[];
  fields: FieldLabel[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirmReject, setConfirmReject] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const open = rows.find((r) => r.id === openId) ?? null;

  const openRow = (row: AppRow, el: HTMLElement) => {
    lastFocus.current = el;
    setOpenId(row.id);
    setRemarks(row.remarks);
    setError("");
    setConfirmReject(false);
  };

  // Esc closes the panel, page behind does not scroll, focus moves in and back
  useEffect(() => {
    if (!openId) return;
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenId(null);
        lastFocus.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  const close = () => {
    setOpenId(null);
    lastFocus.current?.focus();
  };

  const send = async (payload: { status?: Status; remarks?: string }, label: string) => {
    if (!open || busy) return;
    setBusy(label);
    setError("");
    try {
      const res = await fetch("/api/admin/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: open.id, ...payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Could not save. Please try again.");
      } else {
        const u = json.application;
        setRows((prev) =>
          prev.map((r) =>
            r.id === open.id
              ? {
                  ...r,
                  status: u.status,
                  remarks: u.admin_remarks ?? "",
                  reviewedAt: u.reviewed_at,
                }
              : r
          )
        );
        setConfirmReject(false);
        router.refresh(); // keeps the dashboard numbers in sync
      }
    } catch {
      setError("Network problem. Please check your connection and try again.");
    }
    setBusy("");
  };

  const guardian =
    open && typeof open.data.guardian === "object" && open.data.guardian
      ? (open.data.guardian as Record<string, unknown>)
      : null;

  const actionBtn =
    "rounded-full px-5 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <>
      <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="px-5 py-3.5 font-bold">Reference</th>
              <th className="px-5 py-3.5 font-bold">Applicant</th>
              <th className="px-5 py-3.5 font-bold">Chapter</th>
              <th className="px-5 py-3.5 font-bold">Status</th>
              <th className="px-5 py-3.5 font-bold">Received</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-line/60 transition-colors last:border-0 hover:bg-foreground/[0.03]"
              >
                <td className="px-5 py-3.5 font-mono text-xs font-bold">{row.code}</td>
                <td className="px-5 py-3.5">
                  <p className="font-bold">{row.fullName}</p>
                  <p className="text-muted">{row.email}</p>
                </td>
                <td className="px-5 py-3.5">{row.chapter}</td>
                <td className="px-5 py-3.5">
                  <Chip status={row.status} />
                </td>
                <td className="px-5 py-3.5 text-muted">{fmt(row.createdAt)}</td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={(e) => openRow(row, e.currentTarget)}
                    aria-label={`View application ${row.code}`}
                    className="rounded-full border border-line px-4 py-1.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-50 bg-foreground/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="app-title"
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[540px] flex-col bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-brand">{open.code}</p>
                  <h2 id="app-title" className="mt-1 truncate font-heading text-2xl font-extrabold">
                    {open.fullName}
                  </h2>
                  <div className="mt-2">
                    <Chip status={open.status} />
                  </div>
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
                >
                  Close
                </button>
              </div>

              <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
                <section>
                  <h3 className="mb-4 font-heading text-lg font-extrabold">Contact</h3>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Item label="Email" value={open.email} />
                    <Item label="Phone" value={open.phone || "-"} />
                    <Item label="Chapter" value={open.chapter} />
                    <Item label="Received" value={fmt(open.createdAt)} />
                    {open.referral && <Item label="Referred by code" value={open.referral} />}
                    {open.reviewedAt && <Item label="Last reviewed" value={fmt(open.reviewedAt)} />}
                  </dl>
                </section>

                <section>
                  <h3 className="mb-4 font-heading text-lg font-extrabold">Answers</h3>
                  <dl className="space-y-4">
                    {fields.map((f) => (
                      <Item key={f.name} label={f.label} value={show(open.data[f.name])} />
                    ))}
                  </dl>
                </section>

                {guardian && (
                  <section className="rounded-2xl border border-brand/40 bg-brand/5 p-5">
                    <h3 className="mb-4 font-heading text-lg font-extrabold">
                      Parent / guardian
                    </h3>
                    <dl className="grid gap-4 sm:grid-cols-2">
                      <Item label="Name" value={show(guardian.name)} />
                      <Item label="Phone" value={show(guardian.phone)} />
                      <Item label="Email" value={show(guardian.email)} />
                      <Item label="Consent given" value={show(guardian.consent)} />
                    </dl>
                  </section>
                )}

                <section>
                  <label htmlFor="remarks" className="mb-2 block font-heading text-lg font-extrabold">
                    Internal remarks
                  </label>
                  <p className="mb-3 text-sm text-muted">
                    Only admins can see this. The applicant never does.
                  </p>
                  <textarea
                    id="remarks"
                    rows={4}
                    maxLength={2000}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full resize-y rounded-2xl border border-line bg-card px-4 py-3 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                  />
                  <button
                    type="button"
                    disabled={!!busy || remarks === open.remarks}
                    onClick={() => send({ remarks }, "remarks")}
                    className="mt-3 rounded-full border border-line px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy === "remarks" ? "Saving…" : "Save remarks"}
                  </button>
                </section>
              </div>

              {/* Actions */}
              <div className="border-t border-line bg-card px-6 py-5">
                {error && (
                  <p role="alert" className="mb-3 text-sm font-semibold text-red-600">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!!busy || open.status === "shortlisted"}
                    onClick={() => send({ status: "shortlisted", remarks }, "shortlisted")}
                    className={`${actionBtn} bg-sky-100 text-sky-800 hover:bg-sky-200`}
                  >
                    {busy === "shortlisted" ? "Saving…" : "Shortlist"}
                  </button>
                  <button
                    type="button"
                    disabled={!!busy || open.status === "approved"}
                    onClick={() => send({ status: "approved", remarks }, "approved")}
                    className={`${actionBtn} bg-emerald-600 text-white hover:bg-emerald-700`}
                  >
                    {busy === "approved" ? "Saving…" : "Approve"}
                  </button>

                  {confirmReject ? (
                    <>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => send({ status: "rejected", remarks }, "rejected")}
                        className={`${actionBtn} bg-red-600 text-white hover:bg-red-700`}
                      >
                        {busy === "rejected" ? "Saving…" : "Yes, reject"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReject(false)}
                        className={`${actionBtn} border border-line`}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!!busy || open.status === "rejected"}
                      onClick={() => setConfirmReject(true)}
                      className={`${actionBtn} bg-red-100 text-red-700 hover:bg-red-200`}
                    >
                      Reject
                    </button>
                  )}

                  {open.status !== "pending" && !confirmReject && (
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => send({ status: "pending", remarks }, "pending")}
                      className={`${actionBtn} ml-auto border border-line hover:border-brand hover:text-brand`}
                    >
                      Mark pending
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}