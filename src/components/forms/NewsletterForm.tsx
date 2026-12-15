"use client";

import { useId, useRef, useState } from "react";
import { newsletterSchema } from "@/lib/contact";

export default function NewsletterForm({ source = "footer" }: { source?: string }) {
  const uid = useId();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const startedAt = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setMessage(null);

    const parsed = newsletterSchema.safeParse({ email, consent });
    if (!parsed.success) {
      setMessage({ ok: false, text: parsed.error.issues[0]?.message ?? "Please check the form." });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: { email, consent },
          source,
          startedAt: startedAt.current,
          website: trap.current?.value ?? "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setMessage({ ok: true, text: String(data.message ?? "You are subscribed.") });
        if (!data.already) {
          setEmail("");
          setConsent(false);
        }
      } else {
        setMessage({
          ok: false,
          text: data.errors?.email ?? data.error ?? "Something went wrong. Please try again.",
        });
      }
    } catch {
      setMessage({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input ref={trap} type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label htmlFor={`${uid}-email`} className="sr-only">Email address</label>
          <input
            id={`${uid}-email`}
            type="email"
            autoComplete="email"
            placeholder="Your email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-full border border-white/25 bg-white/10 px-5 py-3.5 text-[16px] text-white outline-none placeholder:text-white/50 focus:border-brand focus:ring-4 focus:ring-brand/25"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-brand px-7 py-3.5 text-[15px] font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Subscribing…" : "Subscribe"}
        </button>
      </div>

      <label htmlFor={`${uid}-consent`} className="mt-3 flex cursor-pointer items-start gap-2.5">
        <input
          id={`${uid}-consent`}
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#e2590f]"
        />
        <span className="text-sm leading-relaxed text-white/70">
          I agree to get updates by email. I can unsubscribe at any time. See
          the{" "}
          <a href="/legal/privacy" className="font-bold text-white underline underline-offset-2 hover:text-brand">
            Privacy Policy
          </a>
          .
        </span>
      </label>

      <p
        role={message && !message.ok ? "alert" : "status"}
        aria-live="polite"
        className={`mt-3 min-h-[1.25rem] text-sm font-semibold ${
          message?.ok ? "text-emerald-300" : "text-red-300"
        }`}
      >
        {message?.text ?? ""}
      </p>
    </form>
  );
}