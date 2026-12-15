"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

export type ActionResult = { ok: boolean; error?: string };
export type Option = { value: string; label: string };
export type PersonRow = {
  id: string;
  name: string;
  designation: string;
  category: string;
  chapterId: string | null;
  chapterName: string;
  photoUrl: string | null;
  bio: string;
  social: Record<string, string>;
  order: number;
  active: boolean;
};

type Props = {
  people: PersonRow[];
  chapters: { id: string; name: string }[];
  categories: Option[];
  canNational: boolean;
  save: (formData: FormData) => Promise<ActionResult>;
  setActive: (id: string, active: boolean) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
};

const SOCIALS = [
  { key: "linkedin", label: "LinkedIn" },
  { key: "instagram", label: "Instagram" },
  { key: "x", label: "X (Twitter)" },
  { key: "website", label: "Website" },
];

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

// Shrinks the photo in the browser so uploads are fast and small.
async function compress(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This photo could not be read. Please use a JPG, PNG or WebP photo.");
  }
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare the photo.");
  ctx.fillStyle = "#ffffff"; // transparent PNGs get a white background
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  for (const quality of [0.86, 0.75, 0.62, 0.5]) {
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    if (blob && blob.size <= 700_000) {
      return new File([blob], "photo.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("This photo is too large. Please try a smaller one.");
}

function Avatar({ person }: { person: PersonRow }) {
  return person.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={person.photoUrl}
      alt=""
      className="h-20 w-16 shrink-0 rounded-xl object-cover"
    />
  ) : (
    <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-foreground font-heading text-xl font-extrabold text-white">
      {person.name.trim().slice(0, 2).toUpperCase()}
    </span>
  );
}

function PersonForm({
  person,
  chapters,
  categories,
  canNational,
  save,
  onDone,
  onClose,
}: {
  person: PersonRow | null;
  chapters: { id: string; name: string }[];
  categories: Option[];
  canNational: boolean;
  save: Props["save"];
  onDone: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(person?.name ?? "");
  const [designation, setDesignation] = useState(person?.designation ?? "");
  const [category, setCategory] = useState(person?.category ?? "team");
  const [chapterId, setChapterId] = useState(
    person ? (person.chapterId ?? "") : canNational ? "" : (chapters[0]?.id ?? "")
  );
  const [bio, setBio] = useState(person?.bio ?? "");
  const [order, setOrder] = useState(String(person?.order ?? 0));
  const [active, setActive] = useState(person?.active ?? true);
  const [social, setSocial] = useState<Record<string, string>>(person?.social ?? {});
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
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

  const shownPhoto = preview ?? (removePhoto ? null : (person?.photoUrl ?? null));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      if (person) fd.set("id", person.id);
      fd.set("name", name);
      fd.set("designation", designation);
      fd.set("category", category);
      fd.set("chapter_id", chapterId);
      fd.set("bio", bio);
      fd.set("display_order", order);
      fd.set("is_active", active ? "1" : "0");
      for (const s of SOCIALS) fd.set(`social_${s.key}`, social[s.key] ?? "");
      if (file) fd.set("photo", await compress(file));
      else if (removePhoto) fd.set("remove_photo", "1");

      const res = await save(fd);
      if (res.ok) {
        onDone();
        return;
      }
      setError(res.error ?? "Could not save.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network problem. Please try again."
      );
    }
    setBusy(false);
  };

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <h2 id="person-title" className="font-heading text-2xl font-extrabold">
          {person ? "Edit person" : "Add a person"}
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
        {/* Photo */}
        <div>
          <p className="mb-2 text-sm font-bold">Photo</p>
          <div className="flex items-center gap-4">
            {shownPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownPhoto} alt="" className="h-28 w-24 rounded-xl object-cover" />
            ) : (
              <span className="flex h-28 w-24 items-center justify-center rounded-xl border border-dashed border-line text-xs font-semibold text-muted">
                No photo
              </span>
            )}
            <div className="space-y-2">
              <label
                htmlFor="photo"
                className="inline-block cursor-pointer rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
              >
                {shownPhoto ? "Change photo" : "Choose photo"}
              </label>
              <input
                id="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  setFile(picked);
                  if (picked) setRemovePhoto(false);
                }}
              />
              {shownPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setRemovePhoto(true);
                  }}
                  className="block text-sm font-bold text-red-600 hover:underline"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm text-muted">
            A portrait photo works best. Only upload photos you have permission to
            publish.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="p-name" className="mb-2 block text-sm font-bold">
              Name <span className="text-brand">*</span>
            </label>
            <input
              id="p-name"
              ref={firstRef}
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="p-desig" className="mb-2 block text-sm font-bold">
              Designation <span className="text-brand">*</span>
            </label>
            <input
              id="p-desig"
              required
              maxLength={120}
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="p-cat" className="mb-2 block text-sm font-bold">
              Category
            </label>
            <select
              id="p-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={control}
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="p-chapter" className="mb-2 block text-sm font-bold">
              Chapter
            </label>
            <select
              id="p-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={control}
            >
              {canNational && <option value="">National (whole organisation)</option>}
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="p-bio" className="mb-2 block text-sm font-bold">
            Short bio
          </label>
          <textarea
            id="p-bio"
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className={`${control} resize-y`}
          />
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-bold">Social links (optional)</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {SOCIALS.map((s) => (
              <div key={s.key}>
                <label htmlFor={`p-${s.key}`} className="mb-1.5 block text-xs font-bold text-muted">
                  {s.label}
                </label>
                <input
                  id={`p-${s.key}`}
                  type="url"
                  placeholder="https://"
                  maxLength={200}
                  value={social[s.key] ?? ""}
                  onChange={(e) =>
                    setSocial((prev) => ({ ...prev, [s.key]: e.target.value }))
                  }
                  className={control}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className="grid items-end gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="p-order" className="mb-2 block text-sm font-bold">
              Display order
            </label>
            <input
              id="p-order"
              inputMode="numeric"
              value={order}
              onChange={(e) => setOrder(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className={control}
            />
            <p className="mt-1.5 text-xs text-muted">Lower numbers appear first.</p>
          </div>
          <label htmlFor="p-active" className="flex cursor-pointer items-center gap-3 pb-2">
            <input
              id="p-active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-5 w-5 accent-[#e2590f]"
            />
            <span className="text-sm font-bold">Show on the website</span>
          </label>
        </div>
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || name.trim().length < 2 || designation.trim().length < 2}
          className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : person ? "Save changes" : "Add person"}
        </button>
      </div>
    </form>
  );
}

export default function PeopleManager({
  people,
  chapters,
  categories,
  canNational,
  save,
  setActive,
  remove,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<PersonRow | "new" | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const lastFocus = useRef<HTMLElement | null>(null);

  const catLabel = (v: string) => categories.find((c) => c.value === v)?.label ?? v;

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

  const open = (target: PersonRow | "new", el: HTMLElement) => {
    lastFocus.current = el;
    setEditing(target);
  };
  const close = () => {
    setEditing(null);
    lastFocus.current?.focus();
  };

  const run = async (id: string, task: () => Promise<ActionResult>) => {
    if (busyId) return;
    setBusyId(id);
    setError("");
    try {
      const res = await task();
      if (res.ok) router.refresh();
      else setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setConfirmId(null);
    setBusyId("");
  };

  const hasPlace = canNational || chapters.length > 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {people.length} {people.length === 1 ? "person" : "people"}
        </p>
        {hasPlace && (
          <button
            type="button"
            onClick={(e) => open("new", e.currentTarget)}
            className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            Add a person
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
          {error}
        </p>
      )}

      {people.length === 0 ? (
        <div className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">No people added yet.</p>
          <p className="mt-2 text-muted">
            Add founders, leadership and team members. They appear on the website
            as soon as you save.
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {people.map((p) => (
            <li
              key={p.id}
              className={`rounded-[1.4rem] border border-line bg-card p-4 ${
                p.active ? "" : "opacity-70"
              }`}
            >
              <div className="flex gap-4">
                <Avatar person={p} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-lg font-extrabold">{p.name}</p>
                  <p className="truncate text-sm font-bold text-brand">{p.designation}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">
                      {catLabel(p.category)}
                    </span>
                    <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">
                      {p.chapterName}
                    </span>
                    <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">
                      Order {p.order}
                    </span>
                    {!p.active && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        Hidden
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => open(p, e.currentTarget)}
                  className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => run(p.id, () => setActive(p.id, !p.active))}
                  className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand disabled:opacity-50"
                >
                  {p.active ? "Hide" : "Show"}
                </button>

                {confirmId === p.id ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => run(p.id, () => remove(p.id))}
                      className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {busyId === p.id ? "Deleting…" : "Yes, delete"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(null)}
                      className="rounded-full border border-line px-4 py-1.5 text-sm font-bold"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmId(p.id)}
                    className="ml-auto rounded-full bg-red-100 px-4 py-1.5 text-sm font-bold text-red-700 hover:bg-red-200"
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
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
              aria-labelledby="person-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[560px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <PersonForm
                key={editing === "new" ? "new" : editing.id}
                person={editing === "new" ? null : editing}
                chapters={chapters}
                categories={categories}
                canNational={canNational}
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