"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";

export type ActionResult = { ok: boolean; error?: string };
export type EventRow = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  summary: string;
  description: string;
  chapterId: string | null;
  chapterName: string;
  startsLocal: string;
  endsLocal: string;
  deadlineLocal: string;
  whenLabel: string;
  phase: "upcoming" | "ongoing" | "past";
  venue: string;
  city: string;
  state: string;
  posterUrl: string | null;
  agenda: string;
  eligibility: string;
  contactEmail: string;
  contactPhone: string;
  regEnabled: boolean;
  regOpen: boolean;
  capacity: string;
  featured: boolean;
  status: string;
  registrations: number;
  updates: { note: string; at: string }[];
};

type Props = {
  rows: EventRow[];
  chapters: { id: string; name: string }[];
  canNational: boolean;
  states: string[];
  kinds: { value: string; label: string }[];
  total: number;
  filtered: boolean;
  save: (formData: FormData) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
  addUpdate: (id: string, text: string) => Promise<ActionResult>;
};

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-amber-100 text-amber-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-foreground/10 text-foreground/70",
};
const PHASE_STYLE: Record<string, string> = {
  upcoming: "bg-sky-100 text-sky-800",
  ongoing: "bg-brand/15 text-brand-dark",
  past: "bg-foreground/10 text-foreground/70",
};
const PHASE_LABEL: Record<string, string> = {
  upcoming: "Upcoming",
  ongoing: "Ongoing",
  past: "Past",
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

// Makes the poster small enough to upload (keeps it readable).
async function preparePoster(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This poster could not be read. Please use a JPG, PNG or WebP image.");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare the poster.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  for (const quality of [0.88, 0.78, 0.66, 0.54, 0.42]) {
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    if (blob && blob.size <= 900_000) {
      return new File([blob], "poster.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("This poster is too large. Please try a smaller image.");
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

function EventForm({
  event,
  chapters,
  canNational,
  states,
  kinds,
  save,
  remove,
  addUpdate,
  onDone,
  onClose,
}: {
  event: EventRow | null;
  chapters: Props["chapters"];
  canNational: boolean;
  states: string[];
  kinds: Props["kinds"];
  save: Props["save"];
  remove: Props["remove"];
  addUpdate: Props["addUpdate"];
  onDone: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const editing = event !== null;

  const [title, setTitle] = useState(event?.title ?? "");
  const [slug, setSlug] = useState(event?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [kind, setKind] = useState(event?.kind ?? "event");
  const [chapterId, setChapterId] = useState(
    event ? (event.chapterId ?? "") : canNational ? "" : (chapters[0]?.id ?? "")
  );
  const [summary, setSummary] = useState(event?.summary ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [startsAt, setStartsAt] = useState(event?.startsLocal ?? "");
  const [endsAt, setEndsAt] = useState(event?.endsLocal ?? "");
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [city, setCity] = useState(event?.city ?? "");
  const [state, setState] = useState(event?.state ?? "");
  const [agenda, setAgenda] = useState(event?.agenda ?? "");
  const [eligibility, setEligibility] = useState(event?.eligibility ?? "");
  const [contactEmail, setContactEmail] = useState(event?.contactEmail ?? "");
  const [contactPhone, setContactPhone] = useState(event?.contactPhone ?? "");
  const [regEnabled, setRegEnabled] = useState(event?.regEnabled ?? false);
  const [regOpen, setRegOpen] = useState(event?.regOpen ?? false);
  const [deadline, setDeadline] = useState(event?.deadlineLocal ?? "");
  const [capacity, setCapacity] = useState(event?.capacity ?? "");
  const [featured, setFeatured] = useState(event?.featured ?? false);
  const [status, setStatus] = useState(event?.status ?? "draft");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePoster, setRemovePoster] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [note, setNote] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteMsg, setNoteMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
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

  const shownPoster = preview ?? (removePoster ? null : (event?.posterUrl ?? null));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const fd = new FormData();
      if (event) fd.set("id", event.id);
      else fd.set("slug", slug);
      fd.set("title", title);
      fd.set("kind", kind);
      fd.set("chapter_id", chapterId);
      fd.set("summary", summary);
      fd.set("description", description);
      fd.set("starts_at", startsAt);
      fd.set("ends_at", endsAt);
      fd.set("venue", venue);
      fd.set("city", city);
      fd.set("state", state);
      fd.set("agenda", agenda);
      fd.set("eligibility", eligibility);
      fd.set("contact_email", contactEmail);
      fd.set("contact_phone", contactPhone);
      fd.set("reg_enabled", regEnabled ? "1" : "0");
      fd.set("reg_open", regOpen ? "1" : "0");
      fd.set("reg_deadline", deadline);
      fd.set("capacity", capacity);
      fd.set("featured", featured ? "1" : "0");
      fd.set("status", status);
      if (file) fd.set("poster", await preparePoster(file));
      else if (removePoster) fd.set("remove_poster", "1");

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

  const postNote = async () => {
    if (!event || noteBusy) return;
    setNoteBusy(true);
    setNoteMsg(null);
    try {
      const res = await addUpdate(event.id, note);
      if (res.ok) {
        setNote("");
        setNoteMsg({ ok: true, text: "Update posted on the event page." });
        router.refresh();
      } else {
        setNoteMsg({ ok: false, text: res.error ?? "Could not save." });
      }
    } catch {
      setNoteMsg({ ok: false, text: "Network problem. Please try again." });
    }
    setNoteBusy(false);
  };

  const doDelete = async () => {
    if (!event || deleting) return;
    setDeleting(true);
    setError("");
    try {
      const res = await remove(event.id);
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
        <h2 id="event-title" className="font-heading text-2xl font-extrabold">
          {editing ? "Edit event" : "Add an event"}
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
        {/* Poster */}
        <div>
          <p className="mb-2 text-sm font-bold">Poster</p>
          <div className="flex items-center gap-4">
            {shownPoster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownPoster} alt="" className="h-28 w-24 rounded-xl border border-line object-cover" />
            ) : (
              <span className="flex h-28 w-24 items-center justify-center rounded-xl border border-dashed border-line text-xs font-semibold text-muted">
                No poster
              </span>
            )}
            <div className="space-y-2">
              <label
                htmlFor="e-poster"
                className="inline-block cursor-pointer rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand"
              >
                {shownPoster ? "Change poster" : "Choose poster"}
              </label>
              <input
                id="e-poster"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  setFile(picked);
                  if (picked) setRemovePoster(false);
                }}
              />
              {shownPoster && editing && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setRemovePoster(true);
                  }}
                  className="block text-sm font-bold text-red-600 hover:underline"
                >
                  Remove poster
                </button>
              )}
            </div>
          </div>
        </div>

        <Field id="e-title" label="Title" required>
          <input
            id="e-title"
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
            <span className="font-bold">Web address:</span> /events/{event.slug}{" "}
            <span className="text-muted">(cannot be changed)</span>
          </p>
        ) : (
          <Field
            id="e-slug"
            label="Web address"
            required
            hint="Small letters, numbers and dashes. It cannot be changed later."
          >
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-sm font-semibold text-muted">/events/</span>
              <input
                id="e-slug"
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
          <Field id="e-kind" label="Type">
            <select id="e-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={control}>
              {kinds.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </Field>
          <Field id="e-chapter" label="Organising chapter">
            <select
              id="e-chapter"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className={control}
            >
              {canNational && <option value="">National</option>}
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="e-summary" label="Short summary" required hint="Shown on the cards (10 to 300 characters).">
          <textarea
            id="e-summary"
            rows={2}
            required
            maxLength={300}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className={`${control} resize-y`}
          />
        </Field>

        <Field id="e-desc" label="Description">
          <textarea
            id="e-desc"
            rows={5}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${control} resize-y`}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="e-start" label="Starts (India time)" required>
            <input
              id="e-start"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className={control}
            />
          </Field>
          <Field id="e-end" label="Ends (optional)" hint="Leave empty for a one-day event, or an initiative that keeps going.">
            <input
              id="e-end"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className={control}
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="e-venue" label="Venue">
            <input id="e-venue" maxLength={150} value={venue} onChange={(e) => setVenue(e.target.value)} className={control} />
          </Field>
          <Field id="e-city" label="City">
            <input id="e-city" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} className={control} />
          </Field>
          <Field id="e-state" label="State">
            <select id="e-state" value={state} onChange={(e) => setState(e.target.value)} className={control}>
              <option value="">Not set</option>
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="e-agenda" label="Agenda" hint="One line per item, for example: 10:00 AM | Welcome and introductions (up to 15).">
          <textarea
            id="e-agenda"
            rows={4}
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            className={`${control} resize-y`}
          />
        </Field>

        <Field id="e-elig" label="Eligibility" hint="Who can take part? (up to 500 characters)">
          <textarea
            id="e-elig"
            rows={2}
            maxLength={500}
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value)}
            className={`${control} resize-y`}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="e-cemail" label="Contact email">
            <input id="e-cemail" type="email" maxLength={254} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={control} />
          </Field>
          <Field id="e-cphone" label="Contact phone">
            <input id="e-cphone" type="tel" maxLength={20} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className={control} />
          </Field>
        </div>

        {/* Registration */}
        <fieldset className="space-y-4 rounded-2xl border border-line bg-card p-5">
          <legend className="px-2 text-sm font-extrabold">Registration</legend>

          <label htmlFor="e-regen" className="flex cursor-pointer items-center gap-3">
            <input
              id="e-regen"
              type="checkbox"
              checked={regEnabled}
              onChange={(e) => {
                setRegEnabled(e.target.checked);
                if (!e.target.checked) setRegOpen(false);
              }}
              className="h-5 w-5 accent-[#e2590f]"
            />
            <span className="text-sm font-bold">This event takes registrations</span>
          </label>

          <label htmlFor="e-regopen" className="flex cursor-pointer items-center gap-3">
            <input
              id="e-regopen"
              type="checkbox"
              checked={regOpen}
              disabled={!regEnabled}
              onChange={(e) => setRegOpen(e.target.checked)}
              className="h-5 w-5 accent-[#e2590f] disabled:opacity-40"
            />
            <span className="text-sm font-bold">Registration is open right now</span>
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="e-deadline" label="Registration deadline (optional)">
              <input
                id="e-deadline"
                type="datetime-local"
                disabled={!regEnabled}
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={control}
              />
            </Field>
            <Field id="e-cap" label="Capacity (optional)" hint="Registration closes when it is full.">
              <input
                id="e-cap"
                inputMode="numeric"
                disabled={!regEnabled}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className={control}
              />
            </Field>
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="e-status" label="Status" hint="Only Published events appear on the website.">
            <select id="e-status" value={status} onChange={(e) => setStatus(e.target.value)} className={control}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
          <label htmlFor="e-feat" className="flex cursor-pointer items-center gap-3 self-end pb-2.5">
            <input
              id="e-feat"
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-5 w-5 accent-[#e2590f]"
            />
            <span className="text-sm font-bold">Featured</span>
          </label>
        </div>

        {/* Updates (only for an existing event) */}
        {editing && (
          <section className="rounded-2xl border border-line bg-card p-5">
            <h3 className="font-heading text-lg font-extrabold">Event updates</h3>
            <p className="mt-1 text-sm text-muted">
              Short news shown on the event page, for example a change of time or a thank-you after the event.
            </p>
            <textarea
              aria-label="New update"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`${control} mt-3 resize-y`}
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={postNote}
                disabled={noteBusy || note.trim().length < 3}
                className="rounded-full border border-line px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                {noteBusy ? "Posting…" : "Post update"}
              </button>
              {noteMsg && (
                <p
                  role={noteMsg.ok ? "status" : "alert"}
                  className={`text-sm font-semibold ${noteMsg.ok ? "text-emerald-700" : "text-red-600"}`}
                >
                  {noteMsg.text}
                </p>
              )}
            </div>
            {event.updates.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {event.updates.map((u, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold text-muted">{u.at}</span>
                    <p>{u.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Delete */}
        {editing && (
          <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <h3 className="font-heading text-lg font-extrabold text-red-800">Delete this event</h3>
            <p className="mt-1 text-sm text-red-900">
              {event.registrations > 0
                ? `It has ${event.registrations} registration(s), so it cannot be deleted. Set the status to Archived instead.`
                : "This cannot be undone. If it was ever public, Archived is usually the better choice."}
            </p>
            {event.registrations === 0 &&
              (confirmDelete ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={doDelete}
                    disabled={deleting}
                    className="rounded-full bg-red-600 px-5 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {deleting ? "Deleting…" : "Yes, delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-full border border-red-300 bg-white px-5 py-2 text-sm font-bold"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="mt-3 rounded-full bg-white px-5 py-2 text-sm font-bold text-red-700 ring-1 ring-red-300 hover:bg-red-100"
                >
                  Delete event
                </button>
              ))}
          </section>
        )}
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>
        )}
        <button
          type="submit"
          disabled={busy || title.trim().length < 3 || !startsAt}
          className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : editing ? "Save changes" : "Create event"}
        </button>
      </div>
    </form>
  );
}

export default function EventsManager({
  rows,
  chapters,
  canNational,
  states,
  kinds,
  total,
  filtered,
  save,
  remove,
  addUpdate,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<EventRow | "new" | null>(null);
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

  const open = (target: EventRow | "new", el: HTMLElement) => {
    lastFocus.current = el;
    setEditing(target);
  };

  const kindLabel = (v: string) => kinds.find((k) => k.value === v)?.label ?? v;
  const canCreate = canNational || chapters.length > 0;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {total} {total === 1 ? "item" : "items"}
        </p>
        {canCreate && (
          <button
            type="button"
            onClick={(e) => open("new", e.currentTarget)}
            className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            Add an event
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="mt-4 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">
            {filtered ? "No events match these filters." : "No events yet."}
          </p>
          <p className="mt-2 text-muted">
            {filtered ? "Try clearing the search or changing the filters." : "Create the first event or initiative."}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-card">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                <th className="px-5 py-3.5 font-bold">Event</th>
                <th className="px-5 py-3.5 font-bold">Type</th>
                <th className="px-5 py-3.5 font-bold">When</th>
                <th className="px-5 py-3.5 font-bold">Chapter</th>
                <th className="px-5 py-3.5 font-bold">Registration</th>
                <th className="px-5 py-3.5 font-bold">Status</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-foreground/[0.03]">
                  <td className="max-w-[260px] px-5 py-3.5">
                    <p className="truncate font-bold">
                      {r.featured && <span title="Featured" className="mr-1 text-brand">★</span>}
                      {r.title}
                    </p>
                    <p className="truncate text-xs text-muted">/events/{r.slug}</p>
                  </td>
                  <td className="px-5 py-3.5">{kindLabel(r.kind)}</td>
                  <td className="px-5 py-3.5">
                    <p className="text-muted">{r.whenLabel}</p>
                    <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${PHASE_STYLE[r.phase]}`}>
                      {PHASE_LABEL[r.phase]}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">{r.chapterName}</td>
                  <td className="px-5 py-3.5">
                    {r.regEnabled ? (
                      <>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${r.regOpen ? "bg-emerald-100 text-emerald-800" : "bg-foreground/10 text-foreground/70"}`}>
                          {r.regOpen ? "Open" : "Closed"}
                        </span>
                        <p className="mt-1 text-xs text-muted">{r.registrations} registered</p>
                      </>
                    ) : (
                      <span className="text-muted">Off</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${STATUS_STYLE[r.status] ?? "bg-line"}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                                        <div className="flex flex-wrap items-center justify-end gap-2">
                      {r.regEnabled && (
                        <Link
                          href={`/admin/events/${r.id}/registrations`}
                          className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                        >
                          Registrations ({r.registrations})
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={(e) => open(r, e.currentTarget)}
                        aria-label={`Edit ${r.title}`}
                        className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              aria-labelledby="event-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[640px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <EventForm
                key={editing === "new" ? "new" : editing.id}
                event={editing === "new" ? null : editing}
                chapters={chapters}
                canNational={canNational}
                states={states}
                kinds={kinds}
                save={save}
                remove={remove}
                addUpdate={addUpdate}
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