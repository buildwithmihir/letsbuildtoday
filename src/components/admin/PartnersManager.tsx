"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type ActionResult = { ok: boolean; error?: string };
export type PartnerRow = {
  id: string;
  name: string;
  category: string;
  description: string;
  logoUrl: string;
  websiteUrl: string;
  order: string;
  active: boolean;
};
export type PartnerInput = Omit<PartnerRow, "id"> & { id?: string };

type Props = {
  rows: PartnerRow[];
  categories: { value: string; label: string }[];
  save: (i: PartnerInput) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

// Keeps the logo transparent (PNG) and small enough to upload.
async function prepareLogo(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This logo could not be read. Please use a PNG, JPG or WebP image.");
  }
  for (const max of [700, 520, 380]) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot prepare the logo.");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (blob && blob.size <= 900_000) return new File([blob], "logo.png", { type: "image/png" });
  }
  throw new Error("This logo is too large. Please use a smaller or simpler image.");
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
  categories,
  save,
  remove,
  onClose,
}: {
  row: PartnerRow | null;
  categories: Props["categories"];
  save: Props["save"];
  remove: Props["remove"];
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(row?.name ?? "");
  const [category, setCategory] = useState(row?.category ?? "institutional");
  const [description, setDescription] = useState(row?.description ?? "");
  const [logoUrl, setLogoUrl] = useState(row?.logoUrl ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(row?.websiteUrl ?? "");
  const [order, setOrder] = useState(row?.order ?? "");
  const [active, setActive] = useState(row?.active ?? true);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

  const upload = async (file: File | null) => {
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const small = await prepareLogo(file);
      const fd = new FormData();
      fd.set("file", small);
      const res = await fetch("/api/admin/gallery-upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Upload failed.");
      setLogoUrl(String(data.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    }
    setUploading(false);
  };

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
        if (!busy && !uploading)
          void run(() => save({ id: row?.id, name, category, description, logoUrl, websiteUrl, order, active }));
      }}
      className="mt-3 rounded-2xl border border-brand/40 bg-brand/5 p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <F id="pt-name" label="Organisation name">
          <input id="pt-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={control} />
        </F>
        <F id="pt-cat" label="Category">
          <select id="pt-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={control}>
            {categories.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </F>
        <div className="sm:col-span-2">
          <F id="pt-desc" label="Short description (optional)">
            <textarea id="pt-desc" rows={2} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} className={`${control} resize-y`} />
          </F>
        </div>
        <F id="pt-web" label="Website (optional)" hint="A full https address.">
          <input id="pt-web" type="url" maxLength={300} value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://" className={control} />
        </F>
        <F id="pt-order" label="Display order" hint="Lower numbers come first. Empty = last.">
          <input id="pt-order" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value.replace(/\D/g, "").slice(0, 4))} className={control} />
        </F>

        <div className="sm:col-span-2">
          <p className="mb-2 text-sm font-bold">Logo</p>
          <div className="flex items-center gap-4">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-20 w-28 rounded-xl border border-line bg-white object-contain p-2" />
            ) : (
              <span className="flex h-20 w-28 items-center justify-center rounded-xl border border-dashed border-line text-xs font-semibold text-muted">
                No logo
              </span>
            )}
            <div className="space-y-2">
              <label htmlFor="pt-logo" className="inline-block cursor-pointer rounded-full border border-line bg-card px-4 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                {uploading ? "Uploading…" : logoUrl ? "Change logo" : "Upload a logo"}
                <input
                  id="pt-logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading}
                  className="sr-only"
                  onChange={(e) => {
                    void upload(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
              {logoUrl && (
                <button type="button" onClick={() => setLogoUrl("")} className="block text-sm font-bold text-red-600 hover:underline">
                  Remove logo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <label htmlFor="pt-active" className="mt-4 flex cursor-pointer items-center gap-3">
        <input id="pt-active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-5 w-5 accent-[#e2590f]" />
        <span className="text-sm font-bold">Shown on the website</span>
      </label>

      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy || uploading || name.trim().length < 2} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Saving…" : row ? "Save changes" : "Add partner"}
        </button>
        <button type="button" onClick={onClose} className="rounded-full border border-line px-5 py-2.5 text-sm font-bold">Cancel</button>
        {row &&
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

export default function PartnersManager({ rows, categories, save, remove }: Props) {
  const [open, setOpen] = useState<string | null>(null); // id or "new"
  const catLabel = (v: string) => categories.find((c) => c.value === v)?.label ?? v;

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{rows.length} {rows.length === 1 ? "partner" : "partners"}</p>
        <button type="button" onClick={() => setOpen(open === "new" ? null : "new")} className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">
          Add a partner
        </button>
      </div>

      {open === "new" && <Editor row={null} categories={categories} save={save} remove={remove} onClose={() => setOpen(null)} />}

      {rows.length === 0 && open !== "new" ? (
        <div className="mt-4 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">No partners yet.</p>
          <p className="mt-2 text-muted">Add the organisations that have confirmed their partnership.</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className={`rounded-[1.3rem] border border-line bg-card p-4 ${r.active ? "" : "opacity-70"}`}>
              <div className="flex flex-wrap items-center gap-4">
                {r.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.logoUrl} alt="" className="h-14 w-20 shrink-0 rounded-xl border border-line bg-white object-contain p-1.5" />
                ) : (
                  <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-foreground/5 text-sm font-extrabold text-muted">
                    {r.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{r.name}</p>
                  <p className="truncate text-sm text-muted">
                    {catLabel(r.category)}
                    {!r.active && " · hidden"}
                  </p>
                </div>
                <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="rounded-full border border-line px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                  {open === r.id ? "Close" : "Edit"}
                </button>
              </div>
              {open === r.id && <Editor key={r.id} row={r} categories={categories} save={save} remove={remove} onClose={() => setOpen(null)} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}