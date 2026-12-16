"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type SendInput = { subject: string; body: string; mode: "test" | "all" };
export type SendResult = {
  ok: boolean;
  error?: string;
  sent?: number;
  failed?: number;
};

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] leading-relaxed outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

export default function NewsletterComposer({
  subscribers,
  myEmail,
  send,
}: {
  subscribers: number;
  myEmail: string;
  send: (input: SendInput) => Promise<SendResult>;
}) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const ready = subject.trim().length >= 3 && body.trim().length >= 20;

  const run = async (mode: "test" | "all") => {
    if (busy || !ready) return;
    setBusy(mode);
    setMsg(null);
    try {
      const res = await send({ subject, body, mode });
      if (res.ok) {
        setMsg({
          ok: true,
          text:
            mode === "test"
              ? `A test email was sent to ${myEmail}. Check the inbox (and spam).`
              : `Sent to ${res.sent ?? 0} subscribers${
                  res.failed ? `, ${res.failed} failed (see Email log)` : ""
                }.`,
        });
        if (mode === "all") {
          setConfirm("");
          router.refresh();
        }
      } else {
        setMsg({ ok: false, text: res.error ?? "Could not send." });
      }
    } catch {
      setMsg({ ok: false, text: "Network problem. Please try again." });
    }
    setBusy("");
  };

  return (
    <div className="mt-8 space-y-6">
      <section className="rounded-[1.5rem] border border-line bg-card p-6">
        <div>
          <label htmlFor="nl-subject" className="mb-2 block text-sm font-bold">
            Subject
          </label>
          <input
            id="nl-subject"
            maxLength={150}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={control}
            placeholder="e.g. Registrations for the Patna workshop are open"
          />
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <label htmlFor="nl-body" className="text-sm font-bold">
              Message
            </label>
            <span className="text-xs font-semibold text-muted">
              {body.length}/8000
            </span>
          </div>
          <textarea
            id="nl-body"
            rows={12}
            maxLength={8000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`${control} resize-y`}
            placeholder={
              "Hi everyone,\n\nWrite your news here.\n\nLeave a blank line between paragraphs. A full https link becomes clickable."
            }
          />
          <p className="mt-1.5 text-xs text-muted">
            Plain text only. The email gets the Let&rsquo;s Build Today look, a
            &ldquo;Visit the website&rdquo; button and an unsubscribe link by
            itself.
          </p>
        </div>
      </section>

      <section className="rounded-[1.5rem] border border-line bg-card p-6">
        <h2 className="font-heading text-xl font-extrabold">
          1. Send a test to yourself
        </h2>
        <p className="mt-1 text-sm text-muted">
          Goes only to <strong>{myEmail}</strong>. Always do this first.
        </p>
        <button
          type="button"
          onClick={() => run("test")}
          disabled={!ready || !!busy}
          className="mt-4 rounded-full border border-line px-6 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "test" ? "Sending…" : "Send test email"}
        </button>
      </section>

      <section className="rounded-[1.5rem] border border-brand/40 bg-brand/5 p-6">
        <h2 className="font-heading text-xl font-extrabold">
          2. Send to {subscribers.toLocaleString("en-IN")}{" "}
          {subscribers === 1 ? "subscriber" : "subscribers"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Only people who are <strong>Subscribed</strong> get it. This cannot be
          undone.
        </p>
        <label htmlFor="nl-confirm" className="mt-4 block text-sm font-bold">
          Type SEND to confirm
        </label>
        <input
          id="nl-confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          className={`${control} mt-2 max-w-[200px] font-mono uppercase`}
        />
        <button
          type="button"
          onClick={() => run("all")}
          disabled={
            !ready ||
            !!busy ||
            confirm.trim().toUpperCase() !== "SEND" ||
            subscribers === 0
          }
          className="mt-4 block rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === "all" ? "Sending… please wait" : "Send to all subscribers"}
        </button>
      </section>

      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
