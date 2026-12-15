"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type ActionResult = { ok: boolean; error?: string };
export type IdeaRow = {
  id: string;
  code: string;
  title: string;
  category: string;
  state: string;
  explanation: string;
  solution: string;
  impact: string;
  resources: string;
  chapterId: string | null;
  chapterName: string;
  problemCode: string;
  problemTitle: string;
  submitterName: string;
  submitterEmail: string;
  showName: boolean;
  review: string;
  stage: string;
  isPublic: boolean;
  isFeatured: boolean;
  remarks: string;
  createdAt: string;
};
export type FileRow = { id: string; name: string; sizeKb: number; url: string };
export type UpdateInput = {
  id: string;
  review: string;
  stage: string;
  isPublic: boolean;
  isFeatured: boolean;
  chapterId: string;
  problemCode: string;
  remarks: string;
  note: string;
  notePublic: boolean;
  notify: boolean;
};
export type UpdateResult = ActionResult & {
  row?: {
    review: string;
    stage: string;
    isPublic: boolean;
    isFeatured: boolean;
    chapterId: string | null;
    problemCode: string;
    problemTitle: string;
    remarks: string;
  };
};
export type FilesResult = ActionResult & { files?: FileRow[] };

type Props = {
  rows: IdeaRow[];
  chapters: { id: string; name: string }[];
  canUnassign: boolean;
  update: (input: UpdateInput) => Promise<UpdateResult>;
  loadFiles: (ideaId: string) => Promise<FilesResult>;
};

const STAGES = [
  ["under_consideration", "Under consideration"],
  ["being_implemented", "Being implemented"],
  ["implemented", "Implemented"],
];

const REVIEW_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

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
  onSaved,
  onClose,
}: {
  row: IdeaRow;
  chapters: Props["chapters"];
  canUnassign: boolean;
  update: Props["update"];
  loadFiles: Props["loadFiles"];
  onSaved: (id: string, r: NonNullable<UpdateResult["row"]>) => void;
  onClose: () => void;
}) {
  const [review, setReview] = useState(row.review);
  const [stage, setStage] = useState(row.stage);
  const [isPublic, setIsPublic] = useState(row.isPublic);
  const [isFeatured, setIsFeatured] = useState(row.isFeatured);
  const [chapterId, setChapterId] = useState(row.chapterId ?? "");
  const [problemCode, setProblemCode] = useState(row.problemCode);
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
  const closeRef = useRef<HTMLButtonElement>(null);

  const approved = review === "approved";

  useEffect(() => {
    closeRef.current?.focus();
    let live = true;
    loadFiles(row.id)
      .then((res) => {
        if (!live) return;
        if (res.ok) setFiles(res.files ?? []);
        else setFilesError(res.error ?? "Could not load the documents.");
      })
      .catch(() => live && setFilesError("Could not load the documents."));
    return () => {
      live = false;
    };
  }, [row.id, loadFiles]);

  const dirty =
    review !== row.review ||
    stage !== row.stage ||
    isPublic !== row.isPublic ||
    isFeatured !== row.isFeatured ||
    chapterId !== (row.chapterId ?? "") ||
    problemCode.trim().toUpperCase() !== row.problemCode ||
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
        stage,
        isPublic,
        isFeatured,
        chapterId,
        problemCode: problemCode.trim().toUpperCase(),
        remarks,
        note,
        notePublic,
        notify,
      });
      if (res.ok && res.row) {
        onSaved(row.id, res.row);
        setProblemCode(res.row.problemCode);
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

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold text-brand">{row.code}</p>
          <h2 id="idea-title" className="mt-1 font-heading text-2xl font-extrabold leading-snug">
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
          <h3 className="mb-3 font-heading text-lg font-extrabold">The idea</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item label="Category" value={row.category} />
            <Item label="Shared" value={fmt(row.createdAt)} />
            <Item label="State" value={row.state} />
            <Item
              label="Related problem"
              value={row.problemCode ? `${row.problemCode}: ${row.problemTitle}` : ""}
            />
          </dl>
          <div className="mt-5 space-y-4">
            <Item label="Explanation" value={row.explanation} />
            <Item label="Proposed solution" value={row.solution} />
            <Item label="Expected impact" value={row.impact} />
            <Item label="Resources needed" value={row.resources} />
          </div>
        </section>

        <section className="rounded-2xl border border-brand/40 bg-brand/5 p-5">
          <h3 className="font-heading text-lg font-extrabold">Submitter (private)</h3>
          <p className="mt-1 text-xs font-semibold text-muted">
            The email is never shown on the website.
          </p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <Item label="Name" value={row.submitterName} />
            <Item label="Name may be shown" value={row.showName ? "Yes" : "No"} />
            <div className="sm:col-span-2">
              <dt className="text-xs font-bold uppercase tracking-wider text-muted">Email</dt>
              <dd className="mt-1 break-all text-[15px] font-semibold">
                <a
                  href={`mailto:${row.submitterEmail}`}
                  className="text-brand underline-offset-2 hover:underline"
                >
                  {row.submitterEmail}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section>
          <h3 className="mb-1 font-heading text-lg font-extrabold">Documents</h3>
          <p className="mb-3 text-sm text-muted">
            Visible to admins only. They are never shown on the website.
          </p>
          {filesError && (
            <p role="alert" className="mb-2 text-sm font-semibold text-red-600">{filesError}</p>
          )}
          {files === null && !filesError && <p className="text-sm text-muted">Loading…</p>}
          {files && files.length === 0 && (
            <p className="text-sm text-muted">No documents were attached.</p>
          )}
          <ul className="flex flex-wrap gap-3">
            {(files ?? []).map((f) => (
              <li key={f.id}>
                <a
                  href={f.url || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block rounded-full border border-line bg-card px-4 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                >
                  PDF: {f.name} ({f.sizeKb} KB)
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-5">
          <h3 className="font-heading text-lg font-extrabold">Review</h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="id-review" className="mb-2 block text-sm font-bold">Review status</label>
              <select
                id="id-review"
                value={review}
                onChange={(e) => {
                  setReview(e.target.value);
                  setConfirmReject(false);
                  if (e.target.value !== "approved") {
                    setIsPublic(false);
                    setIsFeatured(false);
                  }
                }}
                className={control}
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label htmlFor="id-stage" className="mb-2 block text-sm font-bold">Stage</label>
              <select
                id="id-stage"
                value={stage}
                disabled={!approved}
                onChange={(e) => setStage(e.target.value)}
                className={control}
              >
                {STAGES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor="id-public" className="flex cursor-pointer items-start gap-3">
            <input
              id="id-public"
              type="checkbox"
              checked={isPublic}
              disabled={!approved}
              onChange={(e) => {
                setIsPublic(e.target.checked);
                if (!e.target.checked) setIsFeatured(false);
              }}
              className="mt-1 h-5 w-5 accent-[#e2590f] disabled:opacity-40"
            />
            <span className="text-sm font-bold">
              Published on the website
              <span className="block font-normal text-muted">
                Only an approved idea can be published. Submitter details stay
                private{row.showName ? ", except the name they allowed" : ""}.
              </span>
            </span>
          </label>

          <label htmlFor="id-featured" className="flex cursor-pointer items-start gap-3">
            <input
              id="id-featured"
              type="checkbox"
              checked={isFeatured}
              disabled={!approved || !isPublic}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#e2590f] disabled:opacity-40"
            />
            <span className="text-sm font-bold">
              Featured on the Ideas page
              <span className="block font-normal text-muted">
                Featured ideas appear first. A published idea can be featured.
              </span>
            </span>
          </label>

          <div>
            <label htmlFor="id-problem" className="mb-2 block text-sm font-bold">
              Related Problem ID
            </label>
            <input
              id="id-problem"
              value={problemCode}
              maxLength={12}
              onChange={(e) => setProblemCode(e.target.value.toUpperCase())}
              placeholder="PRB-1A2B3C4D (leave empty for none)"
              className={`${control} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="id-chapter" className="mb-2 block text-sm font-bold">Assigned chapter</label>
            <select
              id="id-chapter"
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
            <label htmlFor="id-remarks" className="mb-2 block text-sm font-bold">Internal remarks</label>
            <textarea
              id="id-remarks"
              rows={3}
              maxLength={2000}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className={`${control} resize-y`}
            />
            <p className="mt-1 text-xs text-muted">Only admins can see this.</p>
          </div>

          <div>
            <label htmlFor="id-note" className="mb-2 block text-sm font-bold">
              Add an implementation update (optional)
            </label>
            <textarea
              id="id-note"
              rows={3}
              maxLength={1000}
              value={note}
              disabled={!approved}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. A pilot has started in two villages."
              className={`${control} resize-y`}
            />
            <label htmlFor="id-note-public" className="mt-2 flex cursor-pointer items-center gap-2.5">
              <input
                id="id-note-public"
                type="checkbox"
                checked={notePublic}
                onChange={(e) => setNotePublic(e.target.checked)}
                className="h-4 w-4 accent-[#e2590f]"
              />
              <span className="text-sm font-semibold">Show this update publicly</span>
            </label>
          </div>

          <label htmlFor="id-notify" className="flex cursor-pointer items-center gap-2.5">
            <input
              id="id-notify"
              type="checkbox"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
              className="h-4 w-4 accent-[#e2590f]"
            />
            <span className="text-sm font-semibold">
              Email the submitter about this change (an approval, rejection or stage update)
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
            You are about to reject this idea{notify ? " and email the submitter" : ""}. Press the button again to confirm.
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

export default function IdeasManager({
  rows: initial,
  chapters,
  canUnassign,
  update,
  loadFiles,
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
              stage: r.stage,
              isPublic: r.isPublic,
              isFeatured: r.isFeatured,
              chapterId: r.chapterId,
              chapterName: chapters.find((c) => c.id === r.chapterId)?.name ?? "",
              problemCode: r.problemCode,
              problemTitle: r.problemTitle,
              remarks: r.remarks,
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
              <th className="px-5 py-3.5 font-bold">Idea</th>
              <th className="px-5 py-3.5 font-bold">Category</th>
              <th className="px-5 py-3.5 font-bold">Review</th>
              <th className="px-5 py-3.5 font-bold">Stage</th>
              <th className="px-5 py-3.5 font-bold">Public</th>
              <th className="px-5 py-3.5 font-bold">Shared</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-foreground/[0.03]">
                <td className="max-w-[280px] px-5 py-3.5">
                  <p className="truncate font-bold">
                    {r.isFeatured && <span title="Featured" className="mr-1 text-brand">★</span>}
                    {r.title}
                  </p>
                  <p className="font-mono text-xs text-muted">{r.code}</p>
                </td>
                <td className="px-5 py-3.5">{r.category}</td>
                <td className="px-5 py-3.5">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${REVIEW_STYLE[r.review] ?? "bg-line"}`}>
                    {r.review}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  {r.review === "approved"
                    ? (STAGES.find(([v]) => v === r.stage)?.[1] ?? r.stage)
                    : "-"}
                </td>
                <td className="px-5 py-3.5 font-semibold">{r.isPublic ? "Yes" : "No"}</td>
                <td className="px-5 py-3.5 text-muted">{fmt(r.createdAt)}</td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={(e) => {
                      lastFocus.current = e.currentTarget;
                      setOpenId(r.id);
                    }}
                    aria-label={`Review idea ${r.code}`}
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
              aria-labelledby="idea-title"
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