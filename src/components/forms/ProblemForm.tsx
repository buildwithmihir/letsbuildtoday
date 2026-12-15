"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import {
  CheckField,
  SelectField,
  TextareaField,
  TextField,
} from "@/components/forms/fields";
import { PROBLEM_LIMITS, problemSchema } from "@/lib/problems";
import { INDIAN_STATES } from "@/lib/validators";

type Values = {
  title: string;
  category: string;
  description: string;
  state: string;
  district: string;
  locality: string;
  landmark: string;
  reporter_name: string;
  reporter_email: string;
  reporter_phone: string;
  consent: boolean;
};

const EMPTY: Values = {
  title: "",
  category: "",
  description: "",
  state: "",
  district: "",
  locality: "",
  landmark: "",
  reporter_name: "",
  reporter_email: "",
  reporter_phone: "",
  consent: false,
};

type Photo = { id: string; file: File; url: string };

// Shrinks a photo in the browser so uploads are fast and small.
async function compress(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("One of the photos could not be read. Please use JPG, PNG or WebP.");
  }
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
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

  for (const quality of [0.82, 0.7, 0.58, 0.46, 0.36]) {
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    if (blob && blob.size <= PROBLEM_LIMITS.photoBytes) {
      return new File([blob], "photo.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("A photo is too large. Please try a smaller one.");
}

export default function ProblemForm({
  sectors,
}: {
  sectors: { slug: string; name: string }[];
}) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [doc, setDoc] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const startedAt = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;

  // free the preview addresses when the form goes away
  useEffect(
    () => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)),
    []
  );

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const addPhotos = (list: FileList | null) => {
    if (!list) return;
    const room = PROBLEM_LIMITS.maxPhotos - photos.length;
    const picked = Array.from(list)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, Math.max(0, room));
    if (picked.length === 0) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next.photos;
      return next;
    });
    setPhotos((prev) => [
      ...prev,
      ...picked.map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
      })),
    ]);
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const gone = prev.find((p) => p.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  const pickDoc = (file: File | null) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrors((prev) => ({ ...prev, document: "Only PDF files are allowed." }));
      return;
    }
    if (file.size > PROBLEM_LIMITS.documentBytes) {
      setErrors((prev) => ({ ...prev, document: "The PDF is too large (max 1 MB)." }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.document;
      return next;
    });
    setDoc(file);
  };

  const focusFirst = (errs: Record<string, string>) => {
    const order = [
      "title",
      "category",
      "description",
      "state",
      "district",
      "locality",
      "landmark",
      "photos",
      "document",
      "reporter_name",
      "reporter_email",
      "reporter_phone",
      "consent",
    ];
    const first = order.find((n) => errs[n]);
    if (first) setTimeout(() => document.getElementById(first)?.focus(), 0);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setServerError("");

    const parsed = problemSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      focusFirst(errs);
      return;
    }

    setErrors({});
    setStatus("submitting");

    try {
      const fd = new FormData();
      fd.set("data", JSON.stringify(values));
      fd.set("startedAt", String(startedAt.current));
      fd.set("website", trap.current?.value ?? "");
      for (const p of photos) fd.append("photos", await compress(p.file));
      if (doc) fd.set("document", doc);

      const res = await fetch("/api/problems", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        photos.forEach((p) => URL.revokeObjectURL(p.url));
        setCode(String(data.code ?? ""));
        setStatus("success");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (data.errors) {
        setErrors(data.errors);
        focusFirst(data.errors);
      }
      setServerError(
        data.error ?? "Something went wrong. Please check the form and try again."
      );
    } catch (err) {
      setServerError(
        err instanceof Error && !/fetch|network/i.test(err.message)
          ? err.message
          : "Network problem. Please check your connection and try again."
      );
    }
    setStatus("idle");
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard not available: the ID is still visible on screen
    }
  };

  if (status === "success") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-[2rem] border border-line bg-card p-8 text-center shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] sm:p-12"
        role="status"
      >
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand text-white"
        >
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
            />
          </svg>
        </motion.span>
        <h2 className="mt-7 font-heading text-3xl font-extrabold sm:text-4xl">
          Thank you for reporting
        </h2>
        <p className="mx-auto mt-3 max-w-md text-muted">
          We have received your report. Our team will review it, and only
          verified problems are shown publicly. Your contact details are never
          shown. Keep this Problem ID safe.
        </p>
        <div className="mx-auto mt-7 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-dashed border-brand bg-brand/5 px-5 py-4">
          <span className="font-heading text-2xl font-extrabold tracking-wider">
            {code}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="rounded-full border border-line bg-card px-4 py-1.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="mt-9">
          <Button href="/" variant="outline">
            Back to the home page
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-[2rem] border border-line bg-card p-6 shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] sm:p-10"
    >
      {/* spam trap: real people never see or fill this */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {serverError && (
        <p
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {serverError}
        </p>
      )}

      <h2 className="font-heading text-2xl font-extrabold">About the problem</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField
            id="title"
            label="Problem title"
            required
            maxLength={150}
            placeholder="e.g. Broken streetlights near the bus stand"
            value={values.title}
            onChange={(v) => set("title", v)}
            error={errors.title}
          />
        </div>
        <div className="sm:col-span-2">
          <SelectField
            id="category"
            label="Category"
            required
            options={sectors.map((s) => s.slug)}
            labels={Object.fromEntries(sectors.map((s) => [s.slug, s.name]))}
            value={values.category}
            onChange={(v) => set("category", v)}
            error={errors.category}
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="description"
            label="Describe the problem"
            required
            maxLength={3000}
            placeholder="What is happening, how long has it been going on, and who does it affect?"
            value={values.description}
            onChange={(v) => set("description", v)}
            error={errors.description}
          />
        </div>
      </div>

      <h2 className="mt-10 font-heading text-2xl font-extrabold">Where is it?</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <SelectField
          id="state"
          label="State"
          required
          options={INDIAN_STATES}
          value={values.state}
          onChange={(v) => set("state", v)}
          error={errors.state}
          autoComplete="address-level1"
        />
        <TextField
          id="district"
          label="District"
          required
          maxLength={80}
          value={values.district}
          onChange={(v) => set("district", v)}
          error={errors.district}
        />
        <TextField
          id="locality"
          label="City, village or locality"
          required
          maxLength={100}
          value={values.locality}
          onChange={(v) => set("locality", v)}
          error={errors.locality}
        />
        <TextField
          id="landmark"
          label="Address or landmark (optional)"
          maxLength={200}
          value={values.landmark}
          onChange={(v) => set("landmark", v)}
          error={errors.landmark}
        />
      </div>

      <h2 className="mt-10 font-heading text-2xl font-extrabold">Photos and documents</h2>
      <p className="mt-1.5 text-sm text-muted">
        Optional. Add up to {PROBLEM_LIMITS.maxPhotos} photos and one PDF. Only
        share what you are comfortable with: files are reviewed before anything
        is shown publicly.
      </p>

      <div className="mt-5">
        <p className="mb-2 text-sm font-bold">Photos</p>
        <div className="flex flex-wrap gap-3">
          {photos.map((p) => (
            <div key={p.id} className="relative h-24 w-24 overflow-hidden rounded-xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="Selected photo" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                aria-label="Remove this photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-foreground/85 text-sm font-bold text-white"
              >
                ×
              </button>
            </div>
          ))}
          {photos.length < PROBLEM_LIMITS.maxPhotos && (
            <label
              htmlFor="photos"
              className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-foreground/40 text-center text-xs font-bold text-foreground/70 transition-colors hover:border-brand hover:text-brand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
            >
              <span className="text-2xl leading-none">+</span>
              Add photo
              <input
                id="photos"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        {errors.photos && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
            {errors.photos}
          </p>
        )}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-bold">Document (PDF, optional)</p>
        {doc ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="rounded-full bg-foreground/10 px-3 py-1.5 font-semibold">
              {doc.name}
            </span>
            <button
              type="button"
              onClick={() => setDoc(null)}
              className="font-bold text-red-600 hover:underline"
            >
              Remove
            </button>
          </div>
        ) : (
          <label
            htmlFor="document"
            className="inline-block cursor-pointer rounded-full border border-line px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
          >
            Choose a PDF (max 1 MB)
            <input
              id="document"
              type="file"
              accept="application/pdf"
              className="sr-only"
              onChange={(e) => {
                pickDoc(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </label>
        )}
        {errors.document && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
            {errors.document}
          </p>
        )}
      </div>

      <h2 className="mt-10 font-heading text-2xl font-extrabold">Your details</h2>
      <p className="mt-1.5 text-sm text-muted">
        Your name, email and phone number are used only by our team to follow up.
        They are never shown on the website.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <TextField
          id="reporter_name"
          label="Your name"
          required
          maxLength={120}
          autoComplete="name"
          value={values.reporter_name}
          onChange={(v) => set("reporter_name", v)}
          error={errors.reporter_name}
        />
        <TextField
          id="reporter_email"
          label="Email address"
          type="email"
          required
          autoComplete="email"
          value={values.reporter_email}
          onChange={(v) => set("reporter_email", v)}
          error={errors.reporter_email}
        />
        <TextField
          id="reporter_phone"
          label="Phone number (optional)"
          type="tel"
          placeholder="10-digit mobile number"
          autoComplete="tel"
          value={values.reporter_phone}
          onChange={(v) => set("reporter_phone", v)}
          error={errors.reporter_phone}
        />
      </div>

      <div className="mt-8">
        <CheckField
          id="consent"
          checked={values.consent}
          onChange={(v) => set("consent", v)}
          error={errors.consent}
        >
          I have read the{" "}
          <a
            href="/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-brand underline underline-offset-2 hover:text-brand-dark"
          >
            Privacy Policy
          </a>{" "}
          and agree that Let&rsquo;s Build Today may store and use this report
          and my details to review the problem and contact me about it.
        </CheckField>
      </div>

      <div className="mt-8">
        <Button type="submit" arrow disabled={status === "submitting"}>
          {status === "submitting" ? "Submitting…" : "Submit the problem"}
        </Button>
      </div>
    </form>
  );
}