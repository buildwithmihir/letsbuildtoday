"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import SectorIcon from "@/components/agenda/SectorIcon";

export type ActionResult = { ok: boolean; error?: string };
export type SectorRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  intro: string;
  why: string;
  challenges: string;
  priorities: string;
  resources: string;
  active: boolean;
};
export type SaveInput = {
  id?: string;
  slug?: string;
  name: string;
  description: string;
  icon: string;
  intro: string;
  why: string;
  challenges: string;
  priorities: string;
  resources: string;
  active: boolean;
};

type Props = {
  sectors: SectorRow[];
  icons: { value: string; label: string }[];
  save: (input: SaveInput) => Promise<ActionResult>;
  move: (id: string, direction: "up" | "down") => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

function SectorForm({
  sector,
  icons,
  save,
  onDone,
  onClose,
}: {
  sector: SectorRow | null;
  icons: Props["icons"];
  save: Props["save"];
  onDone: () => void;
  onClose: () => void;
}) {
  const editing = sector !== null;
  const [name, setName] = useState(sector?.name ?? "");
  const [slug, setSlug] = useState(sector?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [icon, setIcon] = useState(sector?.icon ?? "compass");
  const [description, setDescription] = useState(sector?.description ?? "");
  const [intro, setIntro] = useState(sector?.intro ?? "");
  const [why, setWhy] = useState(sector?.why ?? "");
  const [challenges, setChallenges] = useState(sector?.challenges ?? "");
  const [priorities, setPriorities] = useState(sector?.priorities ?? "");
  const [resources, setResources] = useState(sector?.resources ?? "");
  const [active, setActive] = useState(sector?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await save({
        id: sector?.id,
        slug: editing ? undefined : slug,
        name,
        description,
        icon,
        intro,
        why,
        challenges,
        priorities,
        resources,
        active,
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

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <h2 id="sector-title" className="font-heading text-2xl font-extrabold">
          {editing ? "Edit sector" : "Add a sector"}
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
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="s-name" className="mb-2 block text-sm font-bold">
              Name <span className="text-brand">*</span>
            </label>
            <input
              id="s-name"
              ref={firstRef}
              required
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!editing && !slugTouched) setSlug(slugify(e.target.value));
              }}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="s-icon" className="mb-2 block text-sm font-bold">Icon</label>
            <select
              id="s-icon"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className={control}
            >
              {icons.map((i) => (
                <option key={i.value} value={i.value}>{i.label}</option>
              ))}
            </select>
          </div>
        </div>

        {editing ? (
          <p className="rounded-2xl bg-foreground/5 px-4 py-3 text-sm">
            <span className="font-bold">Web address:</span> /agenda/{sector.slug}{" "}
            <span className="text-muted">(cannot be changed)</span>
          </p>
        ) : (
          <div>
            <label htmlFor="s-slug" className="mb-2 block text-sm font-bold">
              Web address <span className="text-brand">*</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-sm font-semibold text-muted">/agenda/</span>
              <input
                id="s-slug"
                required
                maxLength={40}
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                className={control}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted">Small letters, numbers and dashes. It cannot be changed later.</p>
          </div>
        )}

        <div>
          <label htmlFor="s-desc" className="mb-2 block text-sm font-bold">
            Short description (shown on the card)
          </label>
          <input
            id="s-desc"
            maxLength={160}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={control}
          />
        </div>

        <div>
          <label htmlFor="s-intro" className="mb-2 block text-sm font-bold">Introduction</label>
          <textarea
            id="s-intro"
            rows={3}
            maxLength={600}
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            className={`${control} resize-y`}
          />
        </div>

        <div>
          <label htmlFor="s-why" className="mb-2 block text-sm font-bold">Why it matters</label>
          <textarea
            id="s-why"
            rows={3}
            maxLength={800}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            className={`${control} resize-y`}
          />
        </div>

        <div>
          <label htmlFor="s-ch" className="mb-2 block text-sm font-bold">Major challenges</label>
          <textarea
            id="s-ch"
            rows={5}
            value={challenges}
            onChange={(e) => setChallenges(e.target.value)}
            className={`${control} resize-y`}
          />
          <p className="mt-1.5 text-xs text-muted">One challenge per line (up to 8).</p>
        </div>

        <div>
          <label htmlFor="s-pr" className="mb-2 block text-sm font-bold">Key development priorities</label>
          <textarea
            id="s-pr"
            rows={5}
            value={priorities}
            onChange={(e) => setPriorities(e.target.value)}
            className={`${control} resize-y`}
          />
          <p className="mt-1.5 text-xs text-muted">One priority per line (up to 8).</p>
        </div>

        <div>
          <label htmlFor="s-res" className="mb-2 block text-sm font-bold">Reports and resources</label>
          <textarea
            id="s-res"
            rows={4}
            value={resources}
            onChange={(e) => setResources(e.target.value)}
            placeholder="Annual report: https://example.org/report.pdf"
            className={`${control} resize-y`}
          />
          <p className="mt-1.5 text-xs text-muted">
            One link per line, written as: Title: https://address (up to 8).
          </p>
        </div>

        <label htmlFor="s-active" className="flex cursor-pointer items-center gap-3">
          <input
            id="s-active"
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-5 w-5 accent-[#e2590f]"
          />
          <span className="text-sm font-bold">
            Shown on the website and in the category lists
          </span>
        </label>
      </div>

      <div className="border-t border-line bg-card px-6 py-5">
        {error && (
          <p role="alert" className="mb-3 text-sm font-semibold text-red-600">{error}</p>
        )}
        <button
          type="submit"
          disabled={busy || name.trim().length < 2}
          className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : editing ? "Save changes" : "Add sector"}
        </button>
      </div>
    </form>
  );
}

export default function SectorsManager({ sectors, icons, save, move, remove }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<SectorRow | "new" | null>(null);
  const [confirmId, setConfirmId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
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
    setConfirmId("");
    setBusyId("");
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{sectors.length} sectors</p>
        <button
          type="button"
          onClick={(e) => {
            lastFocus.current = e.currentTarget;
            setEditing("new");
          }}
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          Add a sector
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>
      )}

      <ul className="mt-5 space-y-3">
        {sectors.map((s, i) => (
          <li
            key={s.id}
            className={`flex flex-wrap items-center gap-4 rounded-[1.3rem] border border-line bg-card p-4 ${
              s.active ? "" : "opacity-70"
            }`}
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
              <SectorIcon name={s.icon} className="h-6 w-6" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-lg font-extrabold">{s.name}</p>
              <p className="truncate text-sm text-muted">/agenda/{s.slug}</p>
              {!s.active && (
                <span className="mt-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  Hidden
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={i === 0 || !!busyId}
                onClick={() => run(s.id, () => move(s.id, "up"))}
                aria-label={`Move ${s.name} up`}
                className="rounded-full border border-line px-3 py-1.5 text-sm font-bold hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === sectors.length - 1 || !!busyId}
                onClick={() => run(s.id, () => move(s.id, "down"))}
                aria-label={`Move ${s.name} down`}
                className="rounded-full border border-line px-3 py-1.5 text-sm font-bold hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={(e) => {
                  lastFocus.current = e.currentTarget;
                  setEditing(s);
                }}
                aria-label={`Edit ${s.name}`}
                className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
              >
                Edit
              </button>

              {confirmId === s.id ? (
                <>
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => run(s.id, () => remove(s.id))}
                    className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {busyId === s.id ? "Deleting…" : "Yes, delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId("")}
                    className="rounded-full border border-line px-4 py-1.5 text-sm font-bold"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(s.id)}
                  className="rounded-full bg-red-100 px-4 py-1.5 text-sm font-bold text-red-700 hover:bg-red-200"
                >
                  Delete
                </button>
              )}
            </div>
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
              aria-labelledby="sector-title"
              className="fixed inset-y-0 right-0 z-50 w-full max-w-[600px] bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <SectorForm
                key={editing === "new" ? "new" : editing.id}
                sector={editing === "new" ? null : editing}
                icons={icons}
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