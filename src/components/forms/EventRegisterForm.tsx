"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Button from "@/components/ui/Button";
import { CheckField, TextareaField, TextField } from "@/components/forms/fields";
import { eventRegSchema, needsGuardian } from "@/lib/event-reg";
import { GUARDIAN_AGE } from "@/lib/validators";

type Values = {
  full_name: string;
  email: string;
  phone: string;
  age: string;
  city: string;
  organisation: string;
  notes: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_consent: boolean;
  consent: boolean;
};

const EMPTY: Values = {
  full_name: "",
  email: "",
  phone: "",
  age: "",
  city: "",
  organisation: "",
  notes: "",
  guardian_name: "",
  guardian_phone: "",
  guardian_consent: false,
  consent: false,
};

export default function EventRegisterForm({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const startedAt = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null);

  const guardianNeeded = needsGuardian(values.age);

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
    const order = [
      "full_name",
      "email",
      "phone",
      "age",
      "city",
      "organisation",
      "notes",
      "guardian_name",
      "guardian_phone",
      "guardian_consent",
      "consent",
    ];
    const first = order.find((n) => errs[n]);
    if (first) setTimeout(() => document.getElementById(first)?.focus(), 0);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setServerError("");

    const parsed = eventRegSchema.safeParse(values);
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
      const res = await fetch("/api/events/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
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
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-[1.8rem] border border-line bg-card p-8 text-center"
        role="status"
      >
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white">
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h3 className="mt-5 font-heading text-2xl font-extrabold">
          You are registered
        </h3>
        <p className="mx-auto mt-2 max-w-md text-muted">
          Thank you for registering for {title}. We have sent the details to
          your email. Keep this registration ID safe.
        </p>
        <div className="mx-auto mt-6 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-dashed border-brand bg-brand/5 px-5 py-3.5">
          <span className="font-heading text-xl font-extrabold tracking-wider">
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
        <p className="mt-5">
          <a
            href={`/pass/${code}`}
            className="font-bold text-brand underline-offset-4 hover:underline"
          >
            Open your entry pass (QR code) →
          </a>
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
        <TextField
          id="full_name"
          label="Full name"
          required
          maxLength={120}
          autoComplete="name"
          value={values.full_name}
          onChange={(v) => set("full_name", v)}
          error={errors.full_name}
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
          label="Phone number"
          type="tel"
          required
          placeholder="10-digit mobile number"
          autoComplete="tel"
          value={values.phone}
          onChange={(v) => set("phone", v)}
          error={errors.phone}
        />
        <TextField
          id="age"
          label="Age"
          type="number"
          required
          maxLength={3}
          value={values.age}
          onChange={(v) => set("age", v)}
          error={errors.age}
        />
        <TextField
          id="city"
          label="City (optional)"
          maxLength={80}
          autoComplete="address-level2"
          value={values.city}
          onChange={(v) => set("city", v)}
          error={errors.city}
        />
        <TextField
          id="organisation"
          label="School, college or organisation (optional)"
          maxLength={150}
          value={values.organisation}
          onChange={(v) => set("organisation", v)}
          error={errors.organisation}
        />
        <div className="sm:col-span-2">
          <TextareaField
            id="notes"
            label="Anything we should know? (optional)"
            maxLength={500}
            value={values.notes}
            onChange={(v) => set("notes", v)}
            error={errors.notes}
          />
        </div>
      </div>

      <AnimatePresence>
        {guardianNeeded && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.35 }}
            className="mt-7 rounded-[1.4rem] border border-brand/40 bg-brand/5 p-5"
          >
            <h3 className="font-heading text-lg font-extrabold">Parent or guardian consent</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Since you are under {GUARDIAN_AGE}, we need the details of a
              parent or guardian who agrees to this registration.
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <TextField
                id="guardian_name"
                label="Parent / guardian name"
                required
                maxLength={120}
                value={values.guardian_name}
                onChange={(v) => set("guardian_name", v)}
                error={errors.guardian_name}
              />
              <TextField
                id="guardian_phone"
                label="Parent / guardian phone"
                type="tel"
                required
                value={values.guardian_phone}
                onChange={(v) => set("guardian_phone", v)}
                error={errors.guardian_phone}
              />
            </div>
            <div className="mt-4">
              <CheckField
                id="guardian_consent"
                checked={values.guardian_consent}
                onChange={(v) => set("guardian_consent", v)}
                error={errors.guardian_consent}
              >
                My parent or guardian is aware of this registration and consents to it.
              </CheckField>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-7">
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
          and agree that Let&rsquo;s Build Today may store and use my details to
          run this event and contact me about it.
        </CheckField>
      </div>

      <div className="mt-7">
        <Button type="submit" arrow disabled={status === "submitting"}>
          {status === "submitting" ? "Registering…" : "Register"}
        </Button>
      </div>
    </form>
  );
}