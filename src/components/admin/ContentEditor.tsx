"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type SaveResult = { ok: boolean; error?: string };
export type FieldConfig = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "lines" | "pairs" | "email";
  max: number;
  help?: string;
  value: string;
  defaultValue: string;
};
export type GroupConfig = {
  title: string;
  description: string;
  fields: FieldConfig[];
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] leading-relaxed outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

export default function ContentEditor({
  groups,
  save,
}: {
  groups: GroupConfig[];
  save: (changes: Record<string, string>) => Promise<SaveResult>;
}) {
  const router = useRouter();

  const initial = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of groups) for (const f of g.fields) map[f.key] = f.value;
    return map;
  }, [groups]);

  const [values, setValues] = useState<Record<string, string>>(initial);
  const [baseline, setBaseline] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const changed = Object.keys(values).filter((k) => values[k] !== baseline[k]);

  const set = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const onSave = async () => {
    if (busy || changed.length === 0) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const changes: Record<string, string> = {};
      for (const k of changed) changes[k] = values[k];
      const res = await save(changes);
      if (res.ok) {
        setBaseline(values);
        setSaved(true);
        router.refresh();
      } else {
        setError(res.error ?? "Could not save.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-10">
      {groups.map((group) => (
        <section
          key={group.title}
          className="rounded-[1.5rem] border border-line bg-card p-6 sm:p-8"
          aria-labelledby={`g-${group.title}`}
        >
          <h2 id={`g-${group.title}`} className="font-heading text-2xl font-extrabold">
            {group.title}
          </h2>
          <p className="mt-1 text-sm text-muted">{group.description}</p>

          <div className="mt-6 space-y-6">
            {group.fields.map((f) => {
              const value = values[f.key] ?? "";
              const id = `f-${f.key}`;
              const long = f.kind !== "text" && f.kind !== "email";
              const rows = f.kind === "lines" || f.kind === "pairs" ? 7 : 4;
              const canReset = value !== f.defaultValue;

              return (
                <div key={f.key}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <label htmlFor={id} className="text-sm font-bold">
                      {f.label}
                    </label>
                    <span
                      className={`text-xs font-semibold ${
                        value.length > f.max ? "text-red-600" : "text-muted"
                      }`}
                    >
                      {value.length}/{f.max}
                    </span>
                  </div>

                  {long ? (
                    <textarea
                      id={id}
                      rows={rows}
                      value={value}
                      onChange={(e) => set(f.key, e.target.value)}
                      aria-describedby={f.help ? `${id}-help` : undefined}
                      className={`${control} resize-y`}
                    />
                  ) : (
                    <input
                      id={id}
                      type={f.kind === "email" ? "email" : "text"}
                      value={value}
                      onChange={(e) => set(f.key, e.target.value)}
                      aria-describedby={f.help ? `${id}-help` : undefined}
                      className={control}
                    />
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    {f.help ? (
                      <p id={`${id}-help`} className="text-xs text-muted">
                        {f.help}
                      </p>
                    ) : (
                      <span />
                    )}
                    {canReset && (
                      <button
                        type="button"
                        onClick={() => set(f.key, f.defaultValue)}
                        className="text-xs font-bold text-brand underline-offset-2 hover:underline"
                      >
                        {f.defaultValue ? "Use standard text" : "Clear"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Save bar */}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-4 rounded-full border border-line bg-card/95 px-5 py-3 shadow-[0_20px_50px_-20px_rgba(15,56,58,0.5)] backdrop-blur">
        <button
          type="button"
          onClick={onSave}
          disabled={busy || changed.length === 0}
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
        <p className="text-sm font-semibold text-muted" aria-live="polite">
          {changed.length > 0
            ? `${changed.length} unsaved ${changed.length === 1 ? "change" : "changes"}`
            : saved
              ? "Saved. This is live on the website now."
              : "No changes yet"}
        </p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}