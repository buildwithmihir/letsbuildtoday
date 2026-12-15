"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type EnquiryRow = {
  id: string;
  code: string;
  kind: string;
  name: string;
  email: string;
  phone: string;
  organisation: string;
  subject: string;
  message: string;
  status: string;
  remarks: string;
  createdAt: string;
};

type Props = {
  rows: EnquiryRow[];
  kinds: { value: string; label: string }[];
  statuses: { value: string; label: string }[];
  update: (id: string, status: string, remarks: string) => Promise<ActionResult>;
};

const STATUS_STYLE: Record<string, string> = {
  new: "bg-amber-100 text-amber-800",
  in_progress: "bg-sky-100 text-sky-800",
  resolved: "bg-emerald-100 text-emerald-800",
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function Detail({
  row,
  statuses,
  update,
  onSaved,
}: {
  row: EnquiryRow;
  statuses: Props["statuses"];
  update: Props["update"];
  onSaved: (status: string, remarks: string) => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(row.status);
  const [remarks, setRemarks] = useState(row.remarks);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = status !== row.status || remarks !== row.remarks;

  const save = async () => {
    if (busy || !dirty) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await update(row.id, status, remarks);
      if (res.ok) {
        onSaved(status, remarks);
        setMsg({ ok: true, text: "Saved." });
        router.refresh();
      } else {
        setMsg({ ok: false, text: res.error ?? "Could not save." });
      }
    } catch {
      setMsg({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy(false);
  };

  return (
    <div className="mt-4 space-y-5 border-t border-line pt-5">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Email</dt>
          <dd className="mt-1 break-all font-semibold">
            <a href={`mailto:${row.email}`} className="text-brand underline-offset-2 hover:underline">{row.email}</a>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Phone</dt>
          <dd className="mt-1 font-semibold">{row.phone || "-"}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Organisation</dt>
          <dd className="mt-1 font-semibold">{row.organisation || "-"}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Subject</dt>
          <dd className="mt-1 font-semibold">{row.subject || "-"}</dd>
        </div>
      </dl>

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Message</p>
        <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-foreground/5 p-4 text-[15px] leading-relaxed">{row.message}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
        <div>
          <label htmlFor={`st-${row.id}`} className="mb-2 block text-sm font-bold">Status</label>
          <select id={`st-${row.id}`} value={status} onChange={(e) => setStatus(e.target.value)} className={control}>
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`rm-${row.id}`} className="mb-2 block text-sm font-bold">Internal remarks</label>
          <textarea id={`rm-${row.id}`} rows={2} maxLength={2000} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={`${control} resize-y`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy || !dirty} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "Saving…" : "Save"}
        </button>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </div>
  );
}

export default function EnquiriesManager({ rows: initial, kinds, statuses, update }: Props) {
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const kindLabel = (v: string) => kinds.find((k) => k.value === v)?.label ?? v;
  const statusLabel = (v: string) => statuses.find((s) => s.value === v)?.label ?? v;

  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="rounded-[1.3rem] border border-line bg-card p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">
                {r.name}
                {r.organisation && <span className="font-semibold text-muted"> · {r.organisation}</span>}
              </p>
              <p className="truncate text-sm text-muted">
                {kindLabel(r.kind)} · {r.subject || r.message.slice(0, 60)} · {r.createdAt}
              </p>
              <p className="font-mono text-xs text-muted">{r.code}</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[r.status] ?? "bg-line"}`}>
              {statusLabel(r.status)}
            </span>
            <button
              type="button"
              onClick={() => setOpen(open === r.id ? null : r.id)}
              aria-expanded={open === r.id}
              className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
            >
              {open === r.id ? "Close" : "Open"}
            </button>
          </div>
          {open === r.id && (
            <Detail
              key={r.id}
              row={r}
              statuses={statuses}
              update={update}
              onSaved={(status, remarks) =>
                setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, status, remarks } : x)))
              }
            />
          )}
        </li>
      ))}
    </ul>
  );
}