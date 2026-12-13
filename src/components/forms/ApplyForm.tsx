"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Button from "@/components/ui/Button";
import {
  CheckField,
  ChipsField,
  SelectField,
  TextareaField,
  TextField,
} from "@/components/forms/fields";
import {
  FORM_FIELDS,
  FORM_META,
  GUARDIAN_AGE,
  buildSchema,
  needsGuardian,
  type FormKey,
} from "@/lib/validators";

// The legal pages live on the main site, so links must be absolute
// (a relative link on a chapter subdomain would not find them).
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const legalLink =
  "font-bold text-brand underline underline-offset-2 hover:text-brand-dark";

type Values = Record<string, string | string[] | boolean>;

function initialValues(form: FormKey): Values {
  const v: Values = {
    consent: false,
    guardian_name: "",
    guardian_phone: "",
    guardian_email: "",
    guardian_consent: false,
  };
  for (const f of FORM_FIELDS[form]) v[f.name] = f.type === "chips" ? [] : "";
  return v;
}

export default function ApplyForm({
  chapterSlug,
  chapterName,
  formType,
}: {
  chapterSlug: string;
  chapterName: string;
  formType: FormKey;
}) {
  const fields = FORM_FIELDS[formType];
  const meta = FORM_META[formType];
  const schema = useMemo(() => buildSchema(formType), [formType]);

  const [values, setValues] = useState<Values>(() => initialValues(formType));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const startedAt = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null); // hidden spam trap

  const guardianNeeded = needsGuardian(formType, values.age);

  const set = (name: string, value: string | string[] | boolean) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const focusFirst = (errs: Record<string, string>) => {
    const order = [
      ...fields.map((f) => f.name),
      "guardian_name",
      "guardian_phone",
      "guardian_email",
      "guardian_consent",
      "consent",
    ];
    const first = order.find((n) => errs[n]);
    if (first) {
      setTimeout(() => document.getElementById(first)?.focus(), 0);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setServerError("");

    const parsed = schema.safeParse(values);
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
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter: chapterSlug,
          form: formType,
          values,
          startedAt: startedAt.current,
          website: trap.current?.value ?? "",
        }),
      });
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
      setServerError(
        data.error ?? "Something went wrong. Please check the form and try again."
      );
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
      // clipboard not available: the code is still visible on screen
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
          Application received
        </h2>
        <p className="mx-auto mt-3 max-w-md text-muted">
          Thank you for joining {chapterName}. Keep this reference ID safe. We
          have also sent it to your email.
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
            Back to {chapterName}
          </Button>
        </div>
      </motion.div>
    );
  }

  const textFieldTypes = ["text", "email", "tel", "number", "url"] as const;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-[2rem] border border-line bg-card p-6 shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] sm:p-10"
    >
      {/* spam trap: real people never see or fill this */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
      >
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
        {fields.map((f) => {
          const wide = f.wide || f.type === "textarea" || f.type === "chips";
          const wrapper = wide ? "sm:col-span-2" : "";
          const error = errors[f.name];

          if (f.type === "chips") {
            return (
              <div key={f.name} className={wrapper}>
                <ChipsField
                  id={f.name}
                  label={f.label}
                  required={f.required}
                  options={f.options ?? []}
                  value={(values[f.name] as string[]) ?? []}
                  onChange={(v) => set(f.name, v)}
                  error={error}
                />
              </div>
            );
          }
          if (f.type === "select") {
            return (
              <div key={f.name} className={wrapper}>
                <SelectField
                  id={f.name}
                  label={f.label}
                  required={f.required}
                  options={f.options ?? []}
                  value={String(values[f.name] ?? "")}
                  onChange={(v) => set(f.name, v)}
                  error={error}
                  help={f.help}
                  autoComplete={f.autoComplete}
                />
              </div>
            );
          }
          if (f.type === "textarea") {
            return (
              <div key={f.name} className={wrapper}>
                <TextareaField
                  id={f.name}
                  label={f.label}
                  required={f.required}
                  placeholder={f.placeholder}
                  maxLength={f.max}
                  value={String(values[f.name] ?? "")}
                  onChange={(v) => set(f.name, v)}
                  error={error}
                  help={f.help}
                />
              </div>
            );
          }
          return (
            <div key={f.name} className={wrapper}>
              <TextField
                id={f.name}
                label={f.label}
                type={textFieldTypes.includes(f.type as never) ? (f.type as "text") : "text"}
                required={f.required}
                placeholder={f.placeholder}
                maxLength={f.max}
                autoComplete={f.autoComplete}
                value={String(values[f.name] ?? "")}
                onChange={(v) =>
                  set(f.name, f.name === "referral_code" ? v.toUpperCase() : v)
                }
                error={error}
                help={f.help}
              />
            </div>
          );
        })}
      </div>

      {/* Parent / guardian consent (only for applicants under 18) */}
      <AnimatePresence>
        {guardianNeeded && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.35 }}
            className="mt-8 rounded-[1.5rem] border border-brand/40 bg-brand/5 p-5 sm:p-7"
          >
            <h3 className="font-heading text-xl font-extrabold">
              Parent or guardian consent
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Since you are under {GUARDIAN_AGE}, we need the details of a parent
              or guardian who knows about and agrees to this registration.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <TextField
                id="guardian_name"
                label="Parent / guardian name"
                required
                maxLength={120}
                value={String(values.guardian_name ?? "")}
                onChange={(v) => set("guardian_name", v)}
                error={errors.guardian_name}
              />
              <TextField
                id="guardian_phone"
                label="Parent / guardian phone"
                type="tel"
                required
                value={String(values.guardian_phone ?? "")}
                onChange={(v) => set("guardian_phone", v)}
                error={errors.guardian_phone}
              />
              <div className="sm:col-span-2">
                <TextField
                  id="guardian_email"
                  label="Parent / guardian email (optional)"
                  type="email"
                  value={String(values.guardian_email ?? "")}
                  onChange={(v) => set("guardian_email", v)}
                  error={errors.guardian_email}
                />
              </div>
            </div>
            <div className="mt-5">
              <CheckField
                id="guardian_consent"
                checked={values.guardian_consent === true}
                onChange={(v) => set("guardian_consent", v)}
                error={errors.guardian_consent}
              >
                My parent or guardian is aware of this registration and consents
                to it.
              </CheckField>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-8">
        <CheckField
          id="consent"
          checked={values.consent === true}
          onChange={(v) => set("consent", v)}
          error={errors.consent}
        >
          I have read the{" "}
          <a
            href={`${MAIN}/legal/privacy`}
            target="_blank"
            rel="noopener noreferrer"
            className={legalLink}
          >
            Privacy Policy
          </a>{" "}
          and{" "}
          <a
            href={`${MAIN}/legal/terms`}
            target="_blank"
            rel="noopener noreferrer"
            className={legalLink}
          >
            Terms &amp; Conditions
          </a>
          , and I agree that Let&rsquo;s Build Today may store and use the
          information I have given here to run this programme and contact me
          about it.
        </CheckField>
      </div>

      <div className="mt-8">
        <Button type="submit" arrow disabled={status === "submitting"}>
          {status === "submitting" ? "Submitting…" : meta.title}
        </Button>
      </div>
    </form>
  );
}