"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type AnnouncementRow = {
  id: string;
  slug: string;
  title: string;
  body: string;
  category: string;
  chapterId: string | null;
  chapterName: string;
  important: boolean;
  publishLocal: string;
  publishLabel: string;
  scheduled: boolean;
  status: string;
};
export type SaveInput = {
  id?: string;
  slug?: string;
  title: string;
  body: string;
  category: string;
  chapterId: string;
  important: boolean;
  publishAt: string;
  status: string;
};

type Props = {
  rows: AnnouncementRow[];
  chapters: { id: string; name: string }[];
  canNational: boolean;
  categories: { value: string; label: string }[];
  total: number;
  filtered: boolean;
  save: (i: SaveInput) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-foreground/10 text-foreground/70",
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function F({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Editor({
  row,
  chapters,
  canNational,
  categories,
  save,
  remove,
  onClose,
}: {
  row: AnnouncementRow | null;
  chapters: Props["chapters"];
  canNational: boolean;
  categories: Props["categories"];
  save: Props["save"];
  remove: Props["remove"];
  onClose: () => void;
}) {
  const router = useRouter();
  const editing = row !== null;
  const [title, setTitle] = useState(row?.title ?? "");
  const [slug, setSlug] = useState(row?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState(row?.category ?? "announcement");
  const [chapterId, setChapterId] = useState(
    row ? (row.chapterId ?? "") : canNational ? "" : (chapters[0]?.id ?? "")
  );
  const [body, setBody] = useState(row?.body ?? "");
  const [publishAt, setPublishAt] = useState(row?.publishLocal ?? "");
  const [important, setImportant] = useState(row?.important ?? false);
  const [status, setStatus] = useState(row?.status ?? "draft");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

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
        if (!busy)
          void run(() =>
            save({ id: row?.id, slug: editing ? undefined : slug, title, body, category, chapterId, important, publishAt, status })
          );
      }}
      className="mt-3 rounded-2xl border border-brand/40 bg-brand/5 p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <F id="an-title" label="Title">
            <input
              id="an-title"
              required
              maxLength={150}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!editing && !slugTouched) setSlug(slugify(e.target.value));
              }}
              className={control}
            />
          </F>
        </div>

        {editing ? (
          <p className="rounded-xl bg-foreground/5 px-4 py-2.5 text-sm sm:col-span-2">
            <span className="font-bold">Web address:</span> /updates/{row.slug} <span className="text-muted">(cannot be changed)</span>
          </p>
        ) : (
          <div className="sm:col-span-2">
            <F id="an-slug" label="Web address" hint="Small letters, numbers and dashes. It cannot be changed later.">
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-sm font-semibold text-muted">/updates/</span>
                <input
                  id="an-slug"
                  required
                  maxLength={60}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                  className={control}
                />
              </div>
            </F>
          </div>
        )}

        <F id="an-cat" label="Category">
          <select id="an-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={control}>
            {categories.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </F>
        <F id="an-chapter" label="Chapter">
          <select id="an-chapter" value={chapterId} onChange={(e) => setChapterId(e.target.value)} className={control}>
            {canNational && <option value="">National</option>}
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </F>

        <div className="sm:col-span-2">
          <F id="an-body" label="Text">
            <textarea id="an-body" required rows={7} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} className={`${control} resize-y`} />
          </F>
        </div>

        <F id="an-time" label="Publish time (India time)" hint="Empty = now. A future time schedules it: it shows up on the website by itself.">
          <input id="an-time" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} className={control} />
        </F>
        <F id="an-status" label="Status" hint="Only Published announcements can be seen.">
          <select id="an-status" value={status} onChange={(e) => setStatus(e.target.value)} className={control}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </F>
      </div>

      <label htmlFor="an-imp" className="mt-4 flex cursor-pointer items-center gap-3">
        <input id="an-imp" type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} className="h-5 w-5 accent-[#e2590f]" />
        <span className="text-sm font-bold">Mark as important</span>
      </label>

      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || title.trim().length < 3} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Saving…" : editing ? "Save changes" : "Create"}
        </button>
        <button type="button" onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-bold">Cancel</button>
        {editing &&
          (confirm ? (
            <>
              <button type="button" onClick={() => void run(() => remove(row.id))} className="ml-auto rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700">
                Yes, delete
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="rounded-full border border-line px-4 py-2.5 text-sm font-bold">No</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirm(true)} className="ml-auto rounded-full bg-red-100 px-5 py-2.5 text-sm font-bold text-red-700 hover:bg-red-200">
              Delete
            </button>
          ))}
      </div>
    </form>
  );
}

export default function AnnouncementsManager({
  rows,
  chapters,
  canNational,
  categories,
  total,
  filtered,
  save,
  remove,
}: Props) {
  const [open, setOpen] = useState<string | null>(null); // id or "new"
  const catLabel = (v: string) => categories.find((c) => c.value === v)?.label ?? v;
  const canCreate = canNational || chapters.length > 0;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{total} {total === 1 ? "announcement" : "announcements"}</p>
        {canCreate && (
          <button type="button" onClick={() => setOpen(open === "new" ? null : "new")} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">
            New announcement
          </button>
        )}
      </div>

      {open === "new" && (
        <Editor row={null} chapters={chapters} canNational={canNational} categories={categories} save={save} remove={remove} onClose={() => setOpen(null)} />
      )}

      {rows.length === 0 && open !== "new" ? (
        <div className="mt-4 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">
            {filtered ? "No announcements match these filters." : "No announcements yet."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-[1.3rem] border border-line bg-card p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {r.important && <span title="Important" className="mr-1 text-brand">★</span>}
                    {r.title}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {catLabel(r.category)} · {r.chapterName} · {r.publishLabel}
                  </p>
                </div>
                {r.scheduled && (
                  <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-800">Scheduled</span>
                )}
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${STATUS_STYLE[r.status] ?? "bg-line"}`}>{r.status}</span>
                <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                  {open === r.id ? "Close" : "Edit"}
                </button>
              </div>
              {open === r.id && (
                <Editor key={r.id} row={r} chapters={chapters} canNational={canNational} categories={categories} save={save} remove={remove} onClose={() => setOpen(null)} />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}