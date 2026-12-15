"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type ChapterActionResult = { ok: boolean; error?: string };
export type ChapterRow = {
  id: string;
  slug: string;
  name: string;
  level: "national" | "state" | "district" | "city";
  parentId: string | null;
  state: string;
  city: string;
  tagline: string;
  description: string;
  imageUrl: string | null;
  active: boolean;
  depth: number;
};

type Props = {
  chapters: ChapterRow[];
  rootDomain: string;
  save: (formData: FormData) => Promise<ChapterActionResult>;
};

const LEVEL_LABEL: Record<string, string> = {
  national: "National",
  state: "State",
  district: "District",
  city: "City",
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/chapter/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

// Keeps the logo transparent (PNG) and makes it small enough to upload.
async function prepareLogo(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This logo could not be read. Please use a PNG, JPG or WebP image.");
  }
  for (const max of [800, 600, 420]) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot prepare the logo.");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/png")
    );
    if (blob && blob.size <= 950_000) {
      return new File([blob], "logo.png", { type: "image/png" });
    }
  }
  throw new Error("This logo is too large. Please use a smaller or simpler image.");
}

function ChapterForm({
  chapter,
  chapters,
  rootDomain,
  save,
  onDone,
  onClose,
}: {
  chapter: ChapterRow | null;
  chapters: ChapterRow[];
  rootDomain: string;
  save: Props["save"];
  onDone: () => void;
  onClose: () => void;
}) {
  const editing = chapter !== null;
  const isNational = chapter?.level === "national";

  const [name, setName] = useState(chapter?.name ?? "");
  const [slug, setSlug] = useState(chapter?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [level, setLevel] = useState<string>(chapter?.level ?? "city");
  const [parentId, setParentId] = useState("");
  const [state, setState] = useState(chapter?.state ?? "");
  const [city, setCity] = useState(chapter?.city ?? "");
  const [tagline, setTagline] = useState(chapter?.tagline ?? "");
  const [description, setDescription] = useState(chapter?.description ?? "");
  const [active, setActive] = useState(chapter?.active ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // allowed parents for the chosen level
  const parents = chapters.filter(
    (c) =>
      c.active &&
      ((level === "state" && c.level === "national") ||
        (level === "district" && c.level === "state") ||
        (level === "city" && (c.level === "state" || c.level === "district")))
  );

  const shownLogo = preview ?? (removeLogo ? null : (chapter?.imageUrl ?? null));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      if (chapter) fd.set("id", chapter.id);
      fd.set("name", name);
      fd.set("state", isNational ? "-" : state);
      fd.set("city", city);
      fd.set("tagline", tagline);
      fd.set("description", description);
      fd.set("is_active", active ? "1" : "0");
      if (!editing) {
        fd.set("slug", slug);
        fd.set("level", level);
        fd.set("parent_id", parentId);
      }
      if (file) fd.set("logo", await prepareLogo(file));
      else if (removeLogo) fd.set("remove_logo", "1");

      const res = await save(fd);
      if (res.ok) {
        onDone();
        return;
      }
      setError(res.error ?? "Could not save.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network problem. Please try again.");
    }
    setBusy(false);
  };

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <h2 id="chapter-title" className="font-heading text-2xl font-extrabold">
          {editing ? "Edit chapter" : "Add a chapter"}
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
        {/* Logo */}
        <div>
          <p className="mb-2 text-sm font-bold">Logo</p>
          <div className="flex items-center gap-4">
            {shownLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shownLogo}
                alt=""
                className="h-24 w-24 rounded-xl border border-line bg-white object-contain p-1"
              />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-line text-xs font-semibold text-muted">
                No logo
              </span>
            )}
            <div className="space-y-2">
              <label
                htmlFor="c-logo"
                className="inline-block cursor-pointer rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
              >
                {shownLogo ? "Change logo" : "Choose logo"}
              </label>
              <input
                id="c-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  setFile(picked);
                  if (picked) setRemoveLogo(false);
                }}
              />
              {shownLogo && editing && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setRemoveLogo(true);
                  }}
                  className="block text-sm font-bold text-red-600 hover:underline"
                >
                  Remove logo
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-muted">
            A PNG with a transparent background looks best.
          </p>
        </div>

        <div>
          <label htmlFor="c-name" className="mb-2 block text-sm font-bold">
            Chapter name <span className="text-brand">*</span>
          </label>
          <input
            id="c-name"
            ref={firstRef}
            required
            maxLength={80}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editing && !slugTouched) setSlug(slugify(e.target.value));
            }}
            className={control}
            placeholder="e.g. Gaya Chapter"
          />
        </div>

        {/* Address, level and parent are fixed once the chapter exists */}
        {editing ? (
          <div className="rounded-2xl bg-foreground/5 px-4 py-3 text-sm">
            <p>
              <span className="font-bold">Web address:</span>{" "}
              {isNational ? rootDomain : `${chapter.slug}.${rootDomain}`}
            </p>
            <p className="mt-1">
              <span className="font-bold">Level:</span> {LEVEL_LABEL[chapter.level]}{" "}
              <span className="text-muted">(cannot be changed)</span>
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="c-level" className="mb-2 block text-sm font-bold">
                  Level
                </label>
                <select
                  id="c-level"
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                    setParentId("");
                  }}
                  className={control}
                >
                  <option value="state">State</option>
                  <option value="district">District</option>
                  <option value="city">City</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-parent" className="mb-2 block text-sm font-bold">
                  Parent chapter <span className="text-brand">*</span>
                </label>
                <select
                  id="c-parent"
                  required
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className={control}
                >
                  <option value="">Select…</option>
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="c-slug" className="mb-2 block text-sm font-bold">
                Web address <span className="text-brand">*</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="c-slug"
                  required
                  maxLength={30}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                  className={control}
                  aria-describedby="c-slug-help"
                />
                <span className="shrink-0 text-sm font-semibold text-muted">
                  .{rootDomain}
                </span>
              </div>
              <p id="c-slug-help" className="mt-1.5 text-xs text-muted">
                This becomes the chapter&rsquo;s own website address and cannot be
                changed later.
              </p>
            </div>
          </>
        )}

        {!isNational && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="c-state" className="mb-2 block text-sm font-bold">
                State <span className="text-brand">*</span>
              </label>
              <input
                id="c-state"
                required
                maxLength={60}
                value={state}
                onChange={(e) => setState(e.target.value)}
                className={control}
              />
            </div>
            <div>
              <label htmlFor="c-city" className="mb-2 block text-sm font-bold">
                City {(editing ? chapter.level : level) === "city" && <span className="text-brand">*</span>}
              </label>
              <input
                id="c-city"
                maxLength={60}
                required={(editing ? chapter.level : level) === "city"}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={control}
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="c-tagline" className="mb-2 block text-sm font-bold">
            Tagline (optional)
          </label>
          <input
            id="c-tagline"
            maxLength={120}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className={control}
            placeholder="e.g. Your idea. Your city. Your move."
            aria-describedby="c-tagline-help"
          />
          <p id="c-tagline-help" className="mt-1.5 text-xs text-muted">
            Each sentence ends with a full stop and appears on its own line. The
            last line is shown in orange.
          </p>
        </div>

        <div>
          <label htmlFor="c-desc" className="mb-2 block text-sm font-bold">
            Short description
          </label>
          <textarea
            id="c-desc"
            rows={4}
            maxLength={600}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${control} resize-y`}
          />
        </div>

        <label htmlFor="c-active" className="flex cursor-pointer items-center gap-3">
          <input
            id="c-active"
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-5 w-5 accent-[#e2590f]"
          />
          <span className="text-sm font-bold">Active (shown on the website)</span>
        </label>

        {!editing && (
          <p className="rounded-2xl bg-foreground/5 px-4 py-3 text-sm text-muted">
            The chapter&rsquo;s three forms are created automatically and stay
            closed until you open them in Form settings.
          </p>
        )}
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || name.trim().length < 3}
          className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : editing ? "Save changes" : "Create chapter"}
        </button>
      </div>
    </form>
  );
}

export default function ChaptersManager({ chapters, rootDomain, save }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<ChapterRow | "new" | null>(null);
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

  const open = (target: ChapterRow | "new", el: HTMLElement) => {
    lastFocus.current = el;
    setEditing(target);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
        </p>
        <button
          type="button"
          onClick={(e) => open("new", e.currentTarget)}
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          Add a chapter
        </button>
      </div>

      <ul className="mt-5 space-y-3">
        {chapters.map((c) => (
          <li
            key={c.id}
            style={{ marginLeft: `${Math.min(c.depth, 3) * 1.5}rem` }}
            className={`flex flex-wrap items-center gap-4 rounded-[1.3rem] border border-line bg-card p-4 ${
              c.active ? "" : "opacity-70"
            }`}
          >
            {c.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={c.imageUrl}
                alt=""
                className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-foreground font-heading text-lg font-extrabold text-white">
                {c.name.trim().slice(0, 2).toUpperCase()}
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-lg font-extrabold">{c.name}</p>
              <p className="truncate text-sm text-muted">
                {c.level === "national" ? rootDomain : `${c.slug}.${rootDomain}`}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">
                  {LEVEL_LABEL[c.level]}
                </span>
                {(c.city || c.state) && c.level !== "national" && (
                  <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">
                    {[c.city, c.state].filter(Boolean).join(", ")}
                  </span>
                )}
                {!c.active && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    Inactive
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => open(c, e.currentTarget)}
              aria-label={`Edit ${c.name}`}
              className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
            >
              Edit
            </button>
          </li>
        ))}
      </ul>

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
              aria-labelledby="chapter-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[560px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <ChapterForm
                key={editing === "new" ? "new" : editing.id}
                chapter={editing === "new" ? null : editing}
                chapters={chapters}
                rootDomain={rootDomain}
                save={save}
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