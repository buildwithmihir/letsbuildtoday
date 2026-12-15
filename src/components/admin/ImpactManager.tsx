"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type StatRow = {
  id: string;
  label: string;
  value: string;
  note: string;
  refKey: string;
  order: string;
  isPublic: boolean;
};
export type StatInput = Omit<StatRow, "id"> & { id?: string };
export type ReportRow = {
  id: string;
  title: string;
  kind: string;
  year: string;
  achievedOn: string;
  summary: string;
  fileUrl: string;
  isPublic: boolean;
};
export type ReportInput = Omit<ReportRow, "id"> & { id?: string };

type Props = {
  stats: StatRow[];
  reports: ReportRow[];
  refs: Record<string, number>;
  refOptions: { value: string; label: string }[];
  kinds: { value: string; label: string }[];
  saveStat: (i: StatInput) => Promise<ActionResult>;
  deleteStat: (id: string) => Promise<ActionResult>;
  saveReport: (i: ReportInput) => Promise<ActionResult>;
  deleteReport: (id: string) => Promise<ActionResult>;
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function F({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Foot({
  busy,
  error,
  canDelete,
  onDelete,
  onCancel,
  saveLabel,
}: {
  busy: boolean;
  error: string;
  canDelete: boolean;
  onDelete: () => void;
  onCancel: () => void;
  saveLabel: string;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-5">
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Saving…" : saveLabel}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-line px-5 py-2.5 text-sm font-bold">
          Cancel
        </button>
        {canDelete &&
          (confirm ? (
            <>
              <button type="button" onClick={onDelete} className="ml-auto rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700">
                Yes, delete
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="rounded-full border border-line px-4 py-2.5 text-sm font-bold">
                No
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className="ml-auto rounded-full bg-red-100 px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-200">
              Delete
            </button>
          ))}
      </div>
    </div>
  );
}

function StatEditor({
  row,
  refs,
  refOptions,
  save,
  remove,
  onClose,
}: {
  row: StatRow | null;
  refs: Props["refs"];
  refOptions: Props["refOptions"];
  save: Props["saveStat"];
  remove: Props["deleteStat"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [label, setLabel] = useState(row?.label ?? "");
  const [value, setValue] = useState(row?.value ?? "");
  const [note, setNote] = useState(row?.note ?? "");
  const [refKey, setRefKey] = useState(row?.refKey ?? "");
  const [order, setOrder] = useState(row?.order ?? "");
  const [isPublic, setIsPublic] = useState(row?.isPublic ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (task: () => Promise<ActionResult>) => {
    setBusy(true);
    setError("");
    try {
      const res = await task();
      if (res.ok) {
        router.refresh();
        onClose();
        return;
      }
      setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void run(() => save({ id: row?.id, label, value, note, refKey, order, isPublic }));
      }}
      className="mt-3 rounded-2xl border border-brand/40 bg-brand/5 p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <F id="st-label" label="Label">
          <input id="st-label" required maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} className={control} placeholder="e.g. Problems verified" />
        </F>
        <F id="st-value" label="Number" hint="A whole number, typed by your team.">
          <input id="st-value" required inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d,]/g, "").slice(0, 13))} className={control} />
        </F>
        <F id="st-note" label="Small note (optional)">
          <input id="st-note" maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} className={control} placeholder="e.g. As of December 2026" />
        </F>
        <F id="st-order" label="Display order" hint="Lower numbers come first. Empty = last.">
          <input id="st-order" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value.replace(/\D/g, "").slice(0, 4))} className={control} />
        </F>
        <div className="sm:col-span-2">
          <F id="st-ref" label="Compare with the system (optional)" hint="Only a hint for you. It never changes the number.">
            <select id="st-ref" value={refKey} onChange={(e) => setRefKey(e.target.value)} className={control}>
              <option value="">No comparison</option>
              {refOptions.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </F>
          {refKey && (
            <p className="mt-2 text-sm font-semibold">
              The system currently has <span className="text-brand">{(refs[refKey] ?? 0).toLocaleString("en-IN")}</span> for this.
            </p>
          )}
        </div>
      </div>
      <label htmlFor="st-public" className="mt-4 flex cursor-pointer items-center gap-3">
        <input id="st-public" type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="h-5 w-5 accent-[#e2590f]" />
        <span className="text-sm font-bold">Shown on the website</span>
      </label>
      <Foot busy={busy} error={error} canDelete={!!row} onDelete={() => row && void run(() => remove(row.id))} onCancel={onClose} saveLabel={row ? "Save" : "Add statistic"} />
    </form>
  );
}

function ReportEditor({
  row,
  kinds,
  save,
  remove,
  onClose,
}: {
  row: ReportRow | null;
  kinds: Props["kinds"];
  save: Props["saveReport"];
  remove: Props["deleteReport"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(row?.title ?? "");
  const [kind, setKind] = useState(row?.kind ?? "annual");
  const [year, setYear] = useState(row?.year ?? String(new Date().getFullYear()));
  const [achievedOn, setAchievedOn] = useState(row?.achievedOn ?? "");
  const [summary, setSummary] = useState(row?.summary ?? "");
  const [fileUrl, setFileUrl] = useState(row?.fileUrl ?? "");
  const [isPublic, setIsPublic] = useState(row?.isPublic ?? true);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file: File | null) => {
    if (!file) return;
    if (file.size > 4_000_000) {
      setError("The PDF is too large (max 4 MB).");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/report-upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Upload failed.");
      setFileUrl(String(data.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    }
    setUploading(false);
  };

  const run = async (task: () => Promise<ActionResult>) => {
    setBusy(true);
    setError("");
    try {
      const res = await task();
      if (res.ok) {
        router.refresh();
        onClose();
        return;
      }
      setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const achievement = kind === "achievement";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !uploading)
          void run(() =>
            save({ id: row?.id, title, kind, year: achievement ? "" : year, achievedOn: achievement ? achievedOn : "", summary, fileUrl, isPublic })
          );
      }}
      className="mt-3 rounded-2xl border border-brand/40 bg-brand/5 p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <F id="rp-title" label="Title">
            <input id="rp-title" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} className={control} />
          </F>
        </div>
        <F id="rp-kind" label="Type">
          <select id="rp-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={control}>
            {kinds.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </F>
        {achievement ? (
          <F id="rp-date" label="Date (optional)">
            <input id="rp-date" type="date" value={achievedOn} onChange={(e) => setAchievedOn(e.target.value)} className={control} />
          </F>
        ) : (
          <F id="rp-year" label="Year">
            <input id="rp-year" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} className={control} />
          </F>
        )}
        <div className="sm:col-span-2">
          <F id="rp-sum" label="Short summary (optional)">
            <textarea id="rp-sum" rows={2} maxLength={400} value={summary} onChange={(e) => setSummary(e.target.value)} className={`${control} resize-y`} />
          </F>
        </div>
        <div className="sm:col-span-2">
          <F id="rp-file" label="PDF or link (optional)" hint="Upload a PDF (max 4 MB), or paste a full https link.">
            <div className="flex flex-wrap items-center gap-3">
              <input id="rp-file" type="url" maxLength={500} value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://" className={`${control} min-w-[220px] flex-1`} />
              <label htmlFor="rp-up" className="cursor-pointer rounded-full border border-line bg-card px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                {uploading ? "Uploading…" : "Upload a PDF"}
                <input
                  id="rp-up"
                  type="file"
                  accept="application/pdf"
                  disabled={uploading}
                  className="sr-only"
                  onChange={(e) => {
                    void upload(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </F>
        </div>
      </div>
      <label htmlFor="rp-public" className="mt-4 flex cursor-pointer items-center gap-3">
        <input id="rp-public" type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="h-5 w-5 accent-[#e2590f]" />
        <span className="text-sm font-bold">Shown on the website</span>
      </label>
      <Foot busy={busy || uploading} error={error} canDelete={!!row} onDelete={() => row && void run(() => remove(row.id))} onCancel={onClose} saveLabel={row ? "Save" : "Add"} />
    </form>
  );
}

export default function ImpactManager({
  stats,
  reports,
  refs,
  refOptions,
  kinds,
  saveStat,
  deleteStat,
  saveReport,
  deleteReport,
}: Props) {
  const [openStat, setOpenStat] = useState<string | null>(null); // id or "new"
  const [openReport, setOpenReport] = useState<string | null>(null);
  const kindLabel = (v: string) => kinds.find((k) => k.value === v)?.label ?? v;

  return (
    <div className="mt-10 space-y-14">
      {/* Statistics */}
      <section aria-labelledby="stats-h">
        <div className="flex items-center justify-between gap-3">
          <h2 id="stats-h" className="font-heading text-2xl font-extrabold">Statistics</h2>
          <button type="button" onClick={() => setOpenStat(openStat === "new" ? null : "new")} className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white hover:bg-brand-dark">
            Add a statistic
          </button>
        </div>
        {openStat === "new" && (
          <StatEditor row={null} refs={refs} refOptions={refOptions} save={saveStat} remove={deleteStat} onClose={() => setOpenStat(null)} />
        )}
        {stats.length === 0 && openStat !== "new" ? (
          <p className="mt-4 rounded-[1.3rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
            No numbers yet. Add the ones your team has checked.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {stats.map((s) => (
              <li key={s.id} className="rounded-[1.3rem] border border-line bg-card p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="min-w-[90px] font-heading text-3xl font-extrabold text-brand">
                    {Number(s.value).toLocaleString("en-IN")}
                  </p>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{s.label}</p>
                    <p className="truncate text-sm text-muted">
                      {s.note || "No note"}
                      {s.refKey && ` · system: ${(refs[s.refKey] ?? 0).toLocaleString("en-IN")}`}
                      {!s.isPublic && " · hidden"}
                    </p>
                  </div>
                  <button type="button" onClick={() => setOpenStat(openStat === s.id ? null : s.id)} className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                    {openStat === s.id ? "Close" : "Edit"}
                  </button>
                </div>
                {openStat === s.id && (
                  <StatEditor key={s.id} row={s} refs={refs} refOptions={refOptions} save={saveStat} remove={deleteStat} onClose={() => setOpenStat(null)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Reports and achievements */}
      <section aria-labelledby="reports-h">
        <div className="flex items-center justify-between gap-3">
          <h2 id="reports-h" className="font-heading text-2xl font-extrabold">Reports and achievements</h2>
          <button type="button" onClick={() => setOpenReport(openReport === "new" ? null : "new")} className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white hover:bg-brand-dark">
            Add a report
          </button>
        </div>
        {openReport === "new" && (
          <ReportEditor row={null} kinds={kinds} save={saveReport} remove={deleteReport} onClose={() => setOpenReport(null)} />
        )}
        {reports.length === 0 && openReport !== "new" ? (
          <p className="mt-4 rounded-[1.3rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
            No reports or achievements yet.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.map((r) => (
              <li key={r.id} className="rounded-[1.3rem] border border-line bg-card p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{r.title}</p>
                    <p className="truncate text-sm text-muted">
                      {kindLabel(r.kind)}
                      {r.year && ` · ${r.year}`}
                      {r.fileUrl ? " · has a file" : ""}
                      {!r.isPublic && " · hidden"}
                    </p>
                  </div>
                  <button type="button" onClick={() => setOpenReport(openReport === r.id ? null : r.id)} className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                    {openReport === r.id ? "Close" : "Edit"}
                  </button>
                </div>
                {openReport === r.id && (
                  <ReportEditor key={r.id} row={r} kinds={kinds} save={saveReport} remove={deleteReport} onClose={() => setOpenReport(null)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}