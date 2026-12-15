"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type ActionResult = { ok: boolean; error?: string };
export type ProblemRow = {
  id: string;
  code: string;
  title: string;
  category: string;
  description: string;
  state: string;
  district: string;
  locality: string;
  landmark: string;
  chapterId: string | null;
  chapterName: string;
  reporterName: string;
  reporterEmail: string;
  reporterPhone: string;
  review: string;
  progress: string;
  isPublic: boolean;
  remarks: string;
  createdAt: string;
  reviewedAt: string | null;
};
export type FileRow = {
  id: string;
  kind: "image" | "document";
  name: string;
  sizeKb: number;
  isPublic: boolean;
  url: string;
};
export type UpdateInput = {
  id: string;
  review: string;
  progress: string;
  isPublic: boolean;
  chapterId: string;
  remarks: string;
  note: string;
  notePublic: boolean;
  notify: boolean;
};
export type UpdateResult = ActionResult & {
  row?: {
    review: string;
    progress: string;
    isPublic: boolean;
    chapterId: string | null;
    remarks: string;
  };
};
export type FilesResult = ActionResult & { files?: FileRow[] };

type Props = {
  rows: ProblemRow[];
  chapters: { id: string; name: string }[];
  canUnassign: boolean;
  update: (input: UpdateInput) => Promise<UpdateResult>;
  loadFiles: (problemId: string) => Promise<FilesResult>;
  setFilePublic: (fileId: string, isPublic: boolean) => Promise<ActionResult>;
};

const PROGRESS = [
  ["reported", "Reported"],
  ["assigned", "Assigned"],
  ["in_progress", "In progress"],
  ["resolved", "Resolved"],
  ["closed", "Closed"],
];

const REVIEW_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  verified: "bg-emerald-100 text-emerald-800",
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

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15 disabled:opacity-50";

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-[15px] font-semibold">
        {value || "-"}
      </dd>
    </div>
  );
}

function Drawer({
  row,
  chapters,
  canUnassign,
  update,
  loadFiles,
  setFilePublic,
  onSaved,
  onClose,
}: {
  row: ProblemRow;
  chapters: Props["chapters"];
  canUnassign: boolean;
  update: Props["update"];
  loadFiles: Props["loadFiles"];
  setFilePublic: Props["setFilePublic"];
  onSaved: (id: string, r: NonNullable<UpdateResult["row"]>) => void;
  onClose: () => void;
}) {
  const [review, setReview] = useState(row.review);
  const [progress, setProgress] = useState(row.progress);
  const [isPublic, setIsPublic] = useState(row.isPublic);
  const [chapterId, setChapterId] = useState(row.chapterId ?? "");
  const [remarks, setRemarks] = useState(row.remarks);
  const [note, setNote] = useState("");
  const [notePublic, setNotePublic] = useState(true);
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [confirmReject, setConfirmReject] = useState(false);
  const [files, setFiles] = useState<FileRow[] | null>(null);
  const [filesError, setFilesError] = useState("");
  const [fileBusy, setFileBusy] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  const verified = review === "verified";

  useEffect(() => {
    closeRef.current?.focus();
    let live = true;
    loadFiles(row.id)
      .then((res) => {
        if (!live) return;
        if (res.ok) setFiles(res.files ?? []);
        else setFilesError(res.error ?? "Could not load the files.");
      })
      .catch(() => live && setFilesError("Could not load the files."));
    return () => {
      live = false;
    };
  }, [row.id, loadFiles]);

  const dirty =
    review !== row.review ||
    progress !== row.progress ||
    isPublic !== row.isPublic ||
    chapterId !== (row.chapterId ?? "") ||
    remarks !== row.remarks ||
    note.trim() !== "";

  const rejecting = review === "rejected" && row.review !== "rejected";

  const onSave = async () => {
    if (busy || !dirty) return;
    if (rejecting && !confirmReject) {
      setConfirmReject(true);
      return;
    }
    setBusy(true);
    setError("");
    setDone("");
    try {
      const res = await update({
        id: row.id,
        review,
        progress,
        isPublic,
        chapterId,
        remarks,
        note,
        notePublic,
        notify,
      });
      if (res.ok && res.row) {
        onSaved(row.id, res.row);
        setNote("");
        setConfirmReject(false);
        setDone("Saved.");
      } else {
        setError(res.error ?? "Could not save.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const toggleFile = async (f: FileRow) => {
    if (fileBusy) return;
    setFileBusy(f.id);
    setFilesError("");
    try {
      const res = await setFilePublic(f.id, !f.isPublic);
      if (res.ok) {
        setFiles((prev) =>
          (prev ?? []).map((x) => (x.id === f.id ? { ...x, isPublic: !x.isPublic } : x))
        );
      } else {
        setFilesError(res.error ?? "Could not save.");
      }
    } catch {
      setFilesError("Network problem. Please try again.");
    }
    setFileBusy("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-brand">{row.code}</p>
          <h2 id="problem-title" className="mt-1 font-heading text-2xl font-extrabold leading-snug">
            {row.title}
          </h2>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
        >
          Close
        </button>
      </div>

      <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
        <section>
          <h3 className="mb-3 font-heading text-lg font-extrabold">The report</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item label="Category" value={row.category} />
            <Item label="Reported" value={fmt(row.createdAt)} />
            <Item label="Place" value={[row.locality, row.district, row.state].join(", ")} />
            <Item label="Landmark" value={row.landmark} />
          </dl>
          <p className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed">{row.description}</p>
        </section>

        <section className="rounded-2xl border border-brand/40 bg-brand/5 p-5">
          <h3 className="font-heading text-lg font-extrabold">Reporter (private)</h3>
          <p className="mt-1 text-xs font-semibold text-muted">
            Never shown on the website.
          </p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <Item label="Name" value={row.reporterName} />
            <Item label="Phone" value={row.reporterPhone} />
            <div className="sm:col-span-2">
              <dt className="text-xs font-bold uppercase tracking-wider text-muted">Email</dt>
              <dd className="mt-1 break-all text-[15px] font-semibold">
                <a href={`mailto:${row.reporterEmail}`} className="text-brand underline-offset-2 hover:underline">
                  {row.reporterEmail}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section>
          <h3 className="mb-1 font-heading text-lg font-extrabold">Photos and documents</h3>
          <p className="mb-3 text-sm text-muted">
            Files are private. Switch one to Public only if it is safe for
            everyone to see (no faces, house numbers or personal papers).
          </p>
          {filesError && (
            <p role="alert" className="mb-2 text-sm font-semibold text-red-600">{filesError}</p>
          )}
          {files === null && !filesError && <p className="text-sm text-muted">Loading…</p>}
          {files && files.length === 0 && (
            <p className="text-sm text-muted">No files were attached.</p>
          )}
          <ul className="grid gap-3 sm:grid-cols-2">
            {(files ?? []).map((f) => (
              <li key={f.id} className="rounded-2xl border border-line bg-card p-3">
                {f.kind === "image" && f.url ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={f.url}
                      alt="Attached photo"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                  </a>
                ) : (
                  <a
                    href={f.url || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex aspect-[4/3] items-center justify-center rounded-xl bg-foreground/5 text-sm font-bold text-brand"
                  >
                    PDF: {f.name}
                  </a>
                )}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      f.isPublic ? "bg-emerald-100 text-emerald-800" : "bg-foreground/10 text-foreground/70"
                    }`}
                  >
                    {f.isPublic ? "Public" : "Private"} · {f.sizeKb} KB
                  </span>
                  <button
                    type="button"
                    disabled={fileBusy === f.id}
                    onClick={() => toggleFile(f)}
                    className="rounded-full border border-line px-3 py-1 text-xs font-bold hover:border-brand hover:text-brand disabled:opacity-50"
                  >
                    {f.isPublic ? "Make private" : "Make public"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-5">
          <h3 className="font-heading text-lg font-extrabold">Review</h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pr-review" className="mb-2 block text-sm font-bold">Review status</label>
              <select
                id="pr-review"
                value={review}
                onChange={(e) => {
                  setReview(e.target.value);
                  setConfirmReject(false);
                  if (e.target.value !== "verified") setIsPublic(false);
                }}
                className={control}
              >
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label htmlFor="pr-progress" className="mb-2 block text-sm font-bold">Progress</label>
              <select
                id="pr-progress"
                value={progress}
                disabled={!verified}
                onChange={(e) => setProgress(e.target.value)}
                className={control}
              >
                {PROGRESS.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor="pr-public" className="flex cursor-pointer items-start gap-3">
            <input
              id="pr-public"
              type="checkbox"
              checked={isPublic}
              disabled={!verified}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#e2590f] disabled:opacity-40"
            />
            <span className="text-sm font-bold">
              Published on the website
              <span className="block font-normal text-muted">
                Only a verified problem can be published. The title, description
                and place become public. Reporter details never do.
              </span>
            </span>
          </label>

          <div>
            <label htmlFor="pr-chapter" className="mb-2 block text-sm font-bold">Assigned chapter</label>
            <select
              id="pr-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={control}
            >
              {canUnassign && <option value="">Not assigned (top admins only)</option>}
              {!canUnassign && chapterId === "" && <option value="">Not assigned</option>}
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pr-remarks" className="mb-2 block text-sm font-bold">Internal remarks</label>
            <textarea
              id="pr-remarks"
              rows={3}
              maxLength={2000}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className={`${control} resize-y`}
            />
            <p className="mt-1 text-xs text-muted">Only admins can see this.</p>
          </div>

          <div>
            <label htmlFor="pr-note" className="mb-2 block text-sm font-bold">
              Add a progress update (optional)
            </label>
            <textarea
              id="pr-note"
              rows={3}
              maxLength={1000}
              value={note}
              disabled={!verified}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. The local office has been informed."
              className={`${control} resize-y`}
            />
            <label htmlFor="pr-note-public" className="mt-2 flex cursor-pointer items-center gap-2.5">
              <input
                id="pr-note-public"
                type="checkbox"
                checked={notePublic}
                onChange={(e) => setNotePublic(e.target.checked)}
                className="h-4 w-4 accent-[#e2590f]"
              />
              <span className="text-sm font-semibold">Show this update publicly</span>
            </label>
          </div>

          <label htmlFor="pr-notify" className="flex cursor-pointer items-center gap-2.5">
            <input
              id="pr-notify"
              type="checkbox"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
              className="h-4 w-4 accent-[#e2590f]"
            />
            <span className="text-sm font-semibold">
              Email the reporter about this change (a verify, reject or progress update)
            </span>
          </label>
        </section>
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>
        )}
        {done && !error && (
          <p role="status" className="mb-3 text-sm font-semibold text-emerald-700">{done}</p>
        )}
        {confirmReject && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-700">
            You are about to reject this report{notify ? " and email the reporter" : ""}. Press the button again to confirm.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSave}
            disabled={busy || !dirty}
            className={`rounded-full px-7 py-3 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              confirmReject ? "bg-red-600 hover:bg-red-700" : "bg-brand hover:bg-brand-dark"
            }`}
          >
            {busy ? "Saving…" : confirmReject ? "Yes, reject" : "Save changes"}
          </button>
          {confirmReject && (
            <button
              type="button"
              onClick={() => setConfirmReject(false)}
              className="rounded-full border border-line px-5 py-3 text-sm font-bold"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProblemsManager({
  rows: initial,
  chapters,
  canUnassign,
  update,
  loadFiles,
  setFilePublic,
}: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const open = rows.find((r) => r.id === openId) ?? null;

  const close = () => {
    setOpenId(null);
    lastFocus.current?.focus();
  };

  // Esc closes the panel and the page behind does not scroll
  useEffect(() => {
    if (!openId) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const onSaved = (id: string, r: NonNullable<UpdateResult["row"]>) => {
    setRows((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              review: r.review,
              progress: r.progress,
              isPublic: r.isPublic,
              chapterId: r.chapterId,
              chapterName: chapters.find((c) => c.id === r.chapterId)?.name ?? "",
              remarks: r.remarks,
              reviewedAt: new Date().toISOString(),
            }
          : x
      )
    );
    router.refresh();
  };

  return (
    <>
      <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="px-5 py-3.5 font-bold">Problem</th>
              <th className="px-5 py-3.5 font-bold">Place</th>
              <th className="px-5 py-3.5 font-bold">Review</th>
              <th className="px-5 py-3.5 font-bold">Progress</th>
              <th className="px-5 py-3.5 font-bold">Public</th>
              <th className="px-5 py-3.5 font-bold">Reported</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-foreground/[0.03]">
                <td className="max-w-[280px] px-5 py-3.5">
                  <p className="truncate font-bold">{r.title}</p>
                  <p className="font-mono text-xs text-muted">{r.code}</p>
                </td>
                <td className="px-5 py-3.5">
                  {r.district}, {r.state}
                  {r.chapterName && <p className="text-xs text-muted">{r.chapterName}</p>}
                </td>
                <td className="px-5 py-3.5">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${REVIEW_STYLE[r.review] ?? "bg-line"}`}>
                    {r.review}
                  </span>
                </td>
                <td className="px-5 py-3.5 capitalize">{r.progress.replace("_", " ")}</td>
                <td className="px-5 py-3.5 font-semibold">{r.isPublic ? "Yes" : "No"}</td>
                <td className="px-5 py-3.5 text-muted">{fmt(r.createdAt)}</td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={(e) => {
                      lastFocus.current = e.currentTarget;
                      setOpenId(r.id);
                    }}
                    aria-label={`Review problem ${r.code}`}
                    className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                  >
                    Review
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
              aria-labelledby="problem-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[600px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <Drawer
                key={open.id}
                row={open}
                chapters={chapters}
                canUnassign={canUnassign}
                update={update}
                loadFiles={loadFiles}
                setFilePublic={setFilePublic}
                onSaved={onSaved}
                onClose={close}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}