"use client";

import { useEffect, useRef, useState } from "react";

export type ActionResult = { ok: boolean; error?: string };
export type SaveFormInput = {
  chapterId: string;
  formType: string;
  isOpen: boolean;
  message: string;
};
export type FormState = {
  formType: string;
  label: string;
  isOpen: boolean;
  message: string;
};
export type ChapterForms = {
  chapterId: string;
  chapterName: string;
  forms: FormState[];
};

function FormRow({
  chapterId,
  form,
  save,
}: {
  chapterId: string;
  form: FormState;
  save: (input: SaveFormInput) => Promise<ActionResult>;
}) {
  const [isOpen, setIsOpen] = useState(form.isOpen);
  const [message, setMessage] = useState(form.message);
  const [saved, setSaved] = useState({ isOpen: form.isOpen, message: form.message });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const dirty = isOpen !== saved.isOpen || message !== saved.message;
  const inputId = `msg-${chapterId}-${form.formType}`;

  const onSave = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await save({ chapterId, formType: form.formType, isOpen, message });
      if (res.ok) {
        setSaved({ isOpen, message });
        setNote({ ok: true, text: "Saved. This is live on the website now." });
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setNote(null), 3500);
      } else {
        setNote({ ok: false, text: res.error ?? "Could not save." });
      }
    } catch {
      setNote({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy(false);
  };

  return (
    <div className="border-t border-line px-6 py-6 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-heading text-lg font-extrabold">{form.label}</p>
          <p
            className={`mt-0.5 text-sm font-bold ${
              isOpen ? "text-emerald-700" : "text-foreground/60"
            }`}
          >
            {isOpen ? "Open for registrations" : "Closed"}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isOpen}
          aria-label={`${form.label} registrations`}
          onClick={() => setIsOpen((v) => !v)}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
            isOpen ? "bg-emerald-600" : "bg-foreground/25"
          }`}
        >
          <span
            className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              isOpen ? "translate-x-6" : ""
            }`}
          />
        </button>
      </div>

      <div className="mt-4">
        <label htmlFor={inputId} className="mb-2 block text-sm font-bold">
          Message shown when closed
        </label>
        <input
          id={inputId}
          value={message}
          maxLength={200}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onSave}
          disabled={!dirty || busy}
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        {note && (
          <p
            role={note.ok ? "status" : "alert"}
            className={`text-sm font-semibold ${
              note.ok ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {note.text}
          </p>
        )}
      </div>
    </div>
  );
}

export default function FormSettings({
  items,
  save,
}: {
  items: ChapterForms[];
  save: (input: SaveFormInput) => Promise<ActionResult>;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
        <p className="font-heading text-xl font-bold">No chapters to manage yet.</p>
        <p className="mt-2 text-muted">
          Forms appear here for every chapter you are allowed to manage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {items.map((chapter) => (
        <section
          key={chapter.chapterId}
          className="overflow-hidden rounded-[1.5rem] border border-line bg-card"
        >
          <h2 className="border-b border-line bg-foreground px-6 py-4 font-heading text-xl font-extrabold text-white">
            {chapter.chapterName}
          </h2>
          {chapter.forms.map((form) => (
            <FormRow
              key={form.formType}
              chapterId={chapter.chapterId}
              form={form}
              save={save}
            />
          ))}
        </section>
      ))}
    </div>
  );
}