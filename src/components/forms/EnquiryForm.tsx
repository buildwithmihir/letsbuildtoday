"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import { CheckField, SelectField, TextareaField, TextField } from "@/components/forms/fields";
import { ENQUIRY_KINDS, enquirySchema } from "@/lib/contact";

type Values = {
  kind: string;
  name: string;
  email: string;
  phone: string;
  organisation: string;
  subject: string;
  message: string;
  consent: boolean;
};

export default function EnquiryForm({
  mode,
}: {
  // "contact": the visitor chooses the type. "partnership": always a partnership enquiry.
  mode: "contact" | "partnership";
}) {
  const partnership = mode === "partnership";
  const [values, setValues] = useState<Values>({
    kind: partnership ? "partnership" : "general",
    name: "",
    email: "",
    phone: "",
    organisation: "",
    subject: "",
    message: "",
    consent: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [code, setCode] = useState("");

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

  const focusFirst = (errs: Record<string, string>) => {
    const order = ["kind", "name", "email", "phone", "organisation", "subject", "message", "consent"];
    const first = order.find((n) => errs[n]);
    if (first) setTimeout(() => document.getElementById(first)?.focus(), 0);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setServerError("");

    const parsed = enquirySchema.safeParse(values);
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
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values,
          startedAt: startedAt.current,
          website: trap.current?.value ?? "",
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        setCode(String(data.code ?? ""));
        setStatus("success");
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

  if (status === "success") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-[1.8rem] border border-line bg-card p-8 text-center"
        role="status"
      >
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h3 className="mt-5 font-heading text-2xl font-extrabold">Message sent</h3>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Thank you. Our team will get back to you. We have sent a confirmation
          to your email.
        </p>
        <p className="mt-4 text-sm font-semibold text-muted">
          Reference: <span className="font-mono font-bold text-foreground">{code}</span>
        </p>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-[1.8rem] border border-line bg-card p-6 sm:p-8"
    >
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

      <div className="grid gap-5 sm:grid-cols-2">
        {!partnership && (
          <div className="sm:col-span-2">
            <SelectField
              id="kind"
              label="What is this about?"
              required
              options={ENQUIRY_KINDS.map((k) => k.value)}
              labels={Object.fromEntries(ENQUIRY_KINDS.map((k) => [k.value, k.label]))}
              value={values.kind}
              onChange={(v) => set("kind", v)}
              error={errors.kind}
            />
          </div>
        )}
        <TextField
          id="name"
          label="Your name"
          required
          maxLength={120}
          autoComplete="name"
          value={values.name}
          onChange={(v) => set("name", v)}
          error={errors.name}
        />
        <TextField
          id="email"
          label="Email address"
          type="email"
          required
          autoComplete="email"
          value={values.email}
          onChange={(v) => set("email", v)}
          error={errors.email}
        />
        <TextField
          id="phone"
          label="Phone number (optional)"
          type="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={(v) => set("phone", v)}
          error={errors.phone}
        />
        <TextField
          id="organisation"
          label={partnership || values.kind === "partnership" ? "Organisation" : "Organisation (optional)"}
          required={partnership || values.kind === "partnership"}
          maxLength={150}
          autoComplete="organization"
          value={values.organisation}
          onChange={(v) => set("organisation", v)}
          error={errors.organisation}
        />
        <div className="sm:col-span-2">
          <TextField
            id="subject"
            label="Subject (optional)"
            maxLength={150}
            value={values.subject}
            onChange={(v) => set("subject", v)}
            error={errors.subject}
          />
        </div>
        <div className="sm:col-span-2">
          <TextareaField
            id="message"
            label={partnership ? "How would you like to partner with us?" : "Your message"}
            required
            maxLength={3000}
            value={values.message}
            onChange={(v) => set("message", v)}
            error={errors.message}
          />
        </div>
      </div>

      <div className="mt-6">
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
          and agree that Let&rsquo;s Build Today may store my details and use
          them to reply to this message.
        </CheckField>
      </div>

      <div className="mt-6">
        <Button type="submit" arrow disabled={status === "submitting"}>
          {status === "submitting" ? "Sending…" : partnership ? "Send enquiry" : "Send message"}
        </Button>
      </div>
    </form>
  );
}