"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import {
  CheckField,
  SelectField,
  TextareaField,
  TextField,
} from "@/components/forms/fields";
import { IDEA_LIMITS, ideaSchema } from "@/lib/ideas";
import { INDIAN_STATES } from "@/lib/validators";

type Values = {
  title: string;
  category: string;
  problem_code: string;
  state: string;
  explanation: string;
  proposed_solution: string;
  expected_impact: string;
  resources: string;
  submitter_name: string;
  submitter_email: string;
  show_name: boolean;
  consent: boolean;
};

export default function IdeaForm({
  sectors,
  initialProblem,
}: {
  sectors: { slug: string; name: string }[];
  initialProblem: { code: string; title: string } | null;
}) {
  const [values, setValues] = useState<Values>({
    title: "",
    category: "",
    problem_code: initialProblem?.code ?? "",
    state: "",
    explanation: "",
    proposed_solution: "",
    expected_impact: "",
    resources: "",
    submitter_name: "",
    submitter_email: "",
    show_name: false,
    consent: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [docs, setDocs] = useState<File[]>([]);
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const startedAt = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null);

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

  const addDoc = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list);
    const next = [...docs];
    for (const f of picked) {
      if (next.length >= IDEA_LIMITS.maxDocs) break;
      if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
        setErrors((p) => ({ ...p, documents: "Only PDF files are allowed." }));
        return;
      }
      if (f.size > IDEA_LIMITS.docBytes) {
        setErrors((p) => ({ ...p, documents: "A PDF is too large (max 1 MB)." }));
        return;
      }
      next.push(f);
    }
    setErrors((p) => {
      const n = { ...p };
      delete n.documents;
      return n;
    });
    setDocs(next);
  };

  const focusFirst = (errs: Record<string, string>) => {
    const order = [
      "title",
      "category",
      "problem_code",
      "state",
      "explanation",
      "proposed_solution",
      "expected_impact",
      "resources",
      "documents",
      "submitter_name",
      "submitter_email",
      "consent",
    ];
    const first = order.find((n) => errs[n]);
    if (first) setTimeout(() => document.getElementById(first)?.focus(), 0);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setServerError("");

    const parsed = ideaSchema.safeParse(values);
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
      for (const d of docs) fd.append("documents", d);

      const res = await fetch("/api/ideas", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        setCode(String(data.code ?? ""));
        setStatus("success");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (data.errors) {
        setErrors(data.errors);
        focusFirst(data.errors);
      }
      setServerError(data.error ?? "Something went wrong. Please check the form and try again.");
    } catch {
      setServerError("Network problem. Please check your connection and try again.");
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
          Thank you for your idea
        </h2>
        <p className="mx-auto mt-3 max-w-md text-muted">
          Our team will review it, and only approved ideas are shown publicly.
          Your email is never shown. Keep this Idea ID safe.
        </p>
        <div className="mx-auto mt-7 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-dashed border-brand bg-brand/5 px-5 py-4">
          <span className="font-heading text-2xl font-extrabold tracking-wider">{code}</span>
          <button
            type="button"
            onClick={copyCode}
            className="rounded-full border border-line bg-card px-4 py-1.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="mt-9">
          <Button href="/ideas" variant="outline">
            See other ideas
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

      <h2 className="font-heading text-2xl font-extrabold">Your idea</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <TextField
            id="title"
            label="Idea title"
            required
            maxLength={150}
            placeholder="e.g. Solar streetlights managed by the village youth club"
            value={values.title}
            onChange={(v) => set("title", v)}
            error={errors.title}
          />
        </div>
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
        <SelectField
          id="state"
          label="State (optional)"
          options={INDIAN_STATES}
          value={values.state}
          onChange={(v) => set("state", v)}
          error={errors.state}
          help="Where would this idea be used?"
        />
        <div className="sm:col-span-2">
          <TextField
            id="problem_code"
            label="Related Problem ID (optional)"
            maxLength={20}
            placeholder="PRB-1A2B3C4D"
            value={values.problem_code}
            onChange={(v) => set("problem_code", v.toUpperCase())}
            error={errors.problem_code}
            help={
              initialProblem
                ? `This idea responds to: ${initialProblem.title}`
                : "If your idea responds to a problem on this website, enter its ID."
            }
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="explanation"
            label="Explain the idea"
            required
            maxLength={3000}
            placeholder="What is the idea, and what is the situation it comes from?"
            value={values.explanation}
            onChange={(v) => set("explanation", v)}
            error={errors.explanation}
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="proposed_solution"
            label="Your proposed solution"
            required
            maxLength={3000}
            placeholder="How would it work, step by step?"
            value={values.proposed_solution}
            onChange={(v) => set("proposed_solution", v)}
            error={errors.proposed_solution}
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="expected_impact"
            label="Expected impact"
            required
            maxLength={1500}
            placeholder="What change could it bring, and for whom?"
            value={values.expected_impact}
            onChange={(v) => set("expected_impact", v)}
            error={errors.expected_impact}
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="resources"
            label="Resources or requirements (optional)"
            maxLength={1000}
            placeholder="People, materials, permissions or money it would need"
            value={values.resources}
            onChange={(v) => set("resources", v)}
            error={errors.resources}
          />
        </div>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-bold">Supporting documents (PDF, optional)</p>
        <div className="flex flex-wrap items-center gap-3">
          {docs.map((d, i) => (
            <span
              key={`${d.name}-${i}`}
              className="flex items-center gap-2 rounded-full bg-foreground/10 px-3 py-1.5 text-sm font-semibold"
            >
              {d.name}
              <button
                type="button"
                onClick={() => setDocs((p) => p.filter((_, j) => j !== i))}
                aria-label={`Remove ${d.name}`}
                className="font-bold text-red-600"
              >
                ×
              </button>
            </span>
          ))}
          {docs.length < IDEA_LIMITS.maxDocs && (
            <label
              htmlFor="documents"
              className="cursor-pointer rounded-full border border-line px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
            >
              Add a PDF (max 1 MB)
              <input
                id="documents"
                type="file"
                accept="application/pdf"
                multiple
                className="sr-only"
                onChange={(e) => {
                  addDoc(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
        {errors.documents && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
            {errors.documents}
          </p>
        )}
      </div>

      <h2 className="mt-10 font-heading text-2xl font-extrabold">About you</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <TextField
          id="submitter_name"
          label="Your name"
          required
          maxLength={120}
          autoComplete="name"
          value={values.submitter_name}
          onChange={(v) => set("submitter_name", v)}
          error={errors.submitter_name}
        />
        <TextField
          id="submitter_email"
          label="Email address"
          type="email"
          required
          autoComplete="email"
          value={values.submitter_email}
          onChange={(v) => set("submitter_email", v)}
          error={errors.submitter_email}
          help="Never shown on the website."
        />
      </div>

      <div className="mt-6 space-y-5">
        <CheckField
          id="show_name"
          checked={values.show_name}
          onChange={(v) => set("show_name", v)}
        >
          You may show my name as the person who shared this idea (optional).
        </CheckField>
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
          and agree that Let&rsquo;s Build Today may store and use this idea and
          my details to review it and contact me about it.
        </CheckField>
      </div>

      <div className="mt-8">
        <Button type="submit" arrow disabled={status === "submitting"}>
          {status === "submitting" ? "Submitting…" : "Share the idea"}
        </Button>
      </div>
    </form>
  );
}