"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type ActionResult = { ok: boolean; error?: string };
export type ImageItem = { url: string; caption: string };
export type GalleryRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  body: string;
  videoUrl: string;
  occurredOn: string;
  chapterId: string | null;
  chapterName: string;
  eventId: string | null;
  featured: boolean;
  status: string;
  consent: boolean;
  images: ImageItem[];
  videoThumb: string | null;
};
export type SaveInput = {
  id?: string;
  slug?: string;
  title: string;
  category: string;
  description: string;
  body: string;
  videoUrl: string;
  occurredOn: string;
  chapterId: string;
  eventId: string;
  featured: boolean;
  status: string;
  consent: boolean;
  images: ImageItem[];
};

type Props = {
  rows: GalleryRow[];
  chapters: { id: string; name: string }[];
  events: { id: string; title: string }[];
  canNational: boolean;
  categories: { value: string; label: string }[];
  total: number;
  filtered: boolean;
  save: (input: SaveInput) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-foreground/10 text-foreground/70",
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

const MAX_IMAGES = 40;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

// Makes a photo small enough to upload (about 700 KB at most).
async function compress(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("A photo could not be read. Please use JPG, PNG or WebP.");
  }
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare the photo.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  for (const quality of [0.86, 0.76, 0.64, 0.52, 0.4]) {
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    if (blob && blob.size <= 700_000) {
      return new File([blob], "photo.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("A photo is too large. Please try a smaller one.");
}

function Field({
  id,
  label,
  required,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">
        {label}
        {required && <span className="text-brand"> *</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ItemForm({
  item,
  chapters,
  events,
  canNational,
  categories,
  save,
  remove,
  onDone,
  onClose,
}: {
  item: GalleryRow | null;
  chapters: Props["chapters"];
  events: Props["events"];
  canNational: boolean;
  categories: Props["categories"];
  save: Props["save"];
  remove: Props["remove"];
  onDone: () => void;
  onClose: () => void;
}) {
  const editing = item !== null;

  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState(item?.category ?? "event");
  const [description, setDescription] = useState(item?.description ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [videoUrl, setVideoUrl] = useState(item?.videoUrl ?? "");
  const [occurredOn, setOccurredOn] = useState(item?.occurredOn ?? "");
  const [chapterId, setChapterId] = useState(
    item ? (item.chapterId ?? "") : canNational ? "" : (chapters[0]?.id ?? "")
  );
  const [eventId, setEventId] = useState(item?.eventId ?? "");
  const [featured, setFeatured] = useState(item?.featured ?? false);
  const [status, setStatus] = useState(item?.status ?? "draft");
  const [consent, setConsent] = useState(item?.consent ?? false);
  const [images, setImages] = useState<ImageItem[]>(item?.images ?? []);

  const [uploading, setUploading] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, Math.max(0, MAX_IMAGES - images.length));
    if (files.length === 0) return;
    setError("");

    for (let i = 0; i < files.length; i++) {
      setUploading(`Uploading photo ${i + 1} of ${files.length}…`);
      try {
        const small = await compress(files[i]);
        const fd = new FormData();
        fd.set("file", small);
        const res = await fetch("/api/admin/gallery-upload", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error ?? "Upload failed.");
        setImages((prev) => [...prev, { url: String(data.url), caption: "" }]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
        break;
      }
    }
    setUploading("");
  };

  const move = (i: number, d: -1 | 1) =>
    setImages((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || uploading) return;
    setError("");
    setBusy(true);
    try {
      const res = await save({
        id: item?.id,
        slug: editing ? undefined : slug,
        title,
        category,
        description,
        body,
        videoUrl,
        occurredOn,
        chapterId,
        eventId,
        featured,
        status,
        consent,
        images,
      });
      if (res.ok) {
        onDone();
        return;
      }
      setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const doDelete = async () => {
    if (!item || deleting) return;
    setDeleting(true);
    setError("");
    try {
      const res = await remove(item.id);
      if (res.ok) {
        onDone();
        return;
      }
      setError(res.error ?? "Could not delete.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setConfirmDelete(false);
    setDeleting(false);
  };

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <h2 id="gallery-title" className="font-heading text-2xl font-extrabold">
          {editing ? "Edit entry" : "Add an entry"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
        >
          Close
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
        <Field id="g-title" label="Title" required>
          <input
            id="g-title"
            ref={firstRef}
            required
            maxLength={150}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!editing && !slugTouched) setSlug(slugify(e.target.value));
            }}
            className={control}
          />
        </Field>

        {editing ? (
          <p className="rounded-2xl bg-foreground/5 px-4 py-3 text-sm">
            <span className="font-bold">Web address:</span> /gallery/{item.slug}{" "}
            <span className="text-muted">(cannot be changed)</span>
          </p>
        ) : (
          <Field id="g-slug" label="Web address" required hint="Small letters, numbers and dashes. It cannot be changed later.">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-sm font-semibold text-muted">/gallery/</span>
              <input
                id="g-slug"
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
          </Field>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="g-cat" label="Category">
            <select id="g-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={control}>
              {categories.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </Field>
          <Field id="g-date" label="Date (optional)">
            <input id="g-date" type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} className={control} />
          </Field>
          <Field id="g-chapter" label="Chapter">
            <select id="g-chapter" value={chapterId} onChange={(e) => setChapterId(e.target.value)} className={control}>
              {canNational && <option value="">National</option>}
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field id="g-event" label="Linked event (optional)">
            <select id="g-event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={control}>
              <option value="">None</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="g-desc" label="Short description" hint="Shown on the cards (up to 400 characters).">
          <textarea id="g-desc" rows={2} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} className={`${control} resize-y`} />
        </Field>

        <Field id="g-body" label="Story or interview text (optional)" hint="Shown in full on the entry's page.">
          <textarea id="g-body" rows={6} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} className={`${control} resize-y`} />
        </Field>

        <Field id="g-video" label="Video link (optional)" hint="A full https link to a YouTube or Vimeo video.">
          <input id="g-video" type="url" maxLength={300} value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className={control} />
        </Field>

        {/* Photos */}
        <section>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold">Photos ({images.length}/{MAX_IMAGES})</h3>
            {images.length < MAX_IMAGES && (
              <label
                htmlFor="g-files"
                className="cursor-pointer rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
              >
                Add photos
                <input
                  id="g-files"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={!!uploading}
                  className="sr-only"
                  onChange={(e) => {
                    void addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">
            The first photo is the cover. Use the arrows to change the order. Photos are uploaded when you choose them.
          </p>
          {uploading && <p role="status" className="mt-2 text-sm font-semibold text-brand">{uploading}</p>}

          <ul className="mt-4 space-y-3">
            {images.map((im, i) => (
              <li key={im.url} className="flex gap-3 rounded-2xl border border-line bg-card p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <label htmlFor={`cap-${i}`} className="sr-only">Caption for photo {i + 1}</label>
                  <input
                    id={`cap-${i}`}
                    maxLength={200}
                    value={im.caption}
                    onChange={(e) =>
                      setImages((prev) => prev.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))
                    }
                    placeholder={i === 0 ? "Caption (cover photo)" : "Caption"}
                    className={control}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} up`} className="rounded-full border border-line px-3 py-1 text-xs font-bold hover:border-brand hover:text-brand disabled:opacity-40">↑</button>
                    <button type="button" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label={`Move photo ${i + 1} down`} className="rounded-full border border-line px-3 py-1 text-xs font-bold hover:border-brand hover:text-brand disabled:opacity-40">↓</button>
                    <button type="button" onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))} className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-200">Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Publishing */}
        <fieldset className="space-y-4 rounded-2xl border border-line bg-card p-5">
          <legend className="px-2 text-sm font-extrabold">Publishing</legend>

          <label htmlFor="g-consent" className="flex cursor-pointer items-start gap-3">
            <input
              id="g-consent"
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#e2590f]"
            />
            <span className="text-sm font-bold">
              I have permission to publish these photos, videos and stories
              <span className="block font-normal text-muted">
                Required to publish. Make sure everyone who can be recognised (or their parent or guardian) has agreed.
              </span>
            </span>
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="g-status" label="Status" hint="Only Published entries appear on the website.">
              <select id="g-status" value={status} onChange={(e) => setStatus(e.target.value)} className={control}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            <label htmlFor="g-feat" className="flex cursor-pointer items-center gap-3 self-end pb-2.5">
              <input
                id="g-feat"
                type="checkbox"
                checked={featured}
                disabled={status !== "published"}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-5 w-5 accent-[#e2590f] disabled:opacity-40"
              />
              <span className="text-sm font-bold">Featured (shown first)</span>
            </label>
          </div>
        </fieldset>

        {editing && (
          <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <h3 className="font-heading text-lg font-extrabold text-red-800">Delete this entry</h3>
            <p className="mt-1 text-sm text-red-900">
              This removes the entry and its photos for good. To just hide it, set the status to Archived.
            </p>
            {confirmDelete ? (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={doDelete} disabled={deleting} className="rounded-full bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-full border border-red-300 bg-white px-5 py-2 text-sm font-bold">
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="mt-3 rounded-full bg-white px-5 py-2 text-sm font-bold text-red-700 ring-1 ring-red-300 hover:bg-red-100">
                Delete entry
              </button>
            )}
          </section>
        )}
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>
        )}
        <button
          type="submit"
          disabled={busy || !!uploading || title.trim().length < 3}
          className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : uploading ? "Wait for the upload…" : editing ? "Save changes" : "Create entry"}
        </button>
      </div>
    </form>
  );
}

export default function GalleryManager({
  rows,
  chapters,
  events,
  canNational,
  categories,
  total,
  filtered,
  save,
  remove,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<GalleryRow | "new" | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const close = () => {
    setEditing(null);
    lastFocus.current?.focus();
  };

  // Esc closes the panel and the page behind does not scroll
  useEffect(() => {
    if (!editing) return;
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
  }, [editing]);

  const open = (target: GalleryRow | "new", el: HTMLElement) => {
    lastFocus.current = el;
    setEditing(target);
  };

  const catLabel = (v: string) => categories.find((c) => c.value === v)?.label ?? v;
  const canCreate = canNational || chapters.length > 0;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {total} {total === 1 ? "entry" : "entries"}
        </p>
        {canCreate && (
          <button
            type="button"
            onClick={(e) => open("new", e.currentTarget)}
            className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            Add an entry
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">
            {filtered ? "No entries match these filters." : "Nothing in the gallery yet."}
          </p>
          <p className="mt-2 text-muted">
            {filtered ? "Try clearing the search or changing the filters." : "Add the first photos, video or story."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => {
            const cover = r.images[0]?.url ?? r.videoThumb;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-[1.3rem] border border-line bg-card p-4">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" className="h-16 w-20 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-foreground/5 text-xs font-bold text-muted">
                    Text
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-lg font-extrabold">
                    {r.featured && <span title="Featured" className="mr-1 text-brand">★</span>}
                    {r.title}
                  </p>
                  <p className="truncate text-sm text-muted">
                    {catLabel(r.category)} · {r.chapterName}
                    {r.images.length > 0 ? ` · ${r.images.length} photo${r.images.length === 1 ? "" : "s"}` : ""}
                    {r.videoUrl ? " · video" : ""}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${STATUS_STYLE[r.status] ?? "bg-line"}`}>
                  {r.status}
                </span>
                <button
                  type="button"
                  onClick={(e) => open(r, e.currentTarget)}
                  aria-label={`Edit ${r.title}`}
                  className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
                >
                  Edit
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <AnimatePresence>
        {editing && (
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
              aria-labelledby="gallery-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[640px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <ItemForm
                key={editing === "new" ? "new" : editing.id}
                item={editing === "new" ? null : editing}
                chapters={chapters}
                events={events}
                canNational={canNational}
                categories={categories}
                save={save}
                remove={remove}
                onDone={() => {
                  router.refresh();
                  close();
                }}
                onClose={close}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}