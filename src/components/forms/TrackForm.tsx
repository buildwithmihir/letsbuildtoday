"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";

export type TrackedProblem = {
  code: string;
  title: string;
  category: string;
  place: string;
  submittedAt: string;
  review: "pending" | "verified" | "rejected" | string;
  progress: string;
  isPublic: boolean;
  updates: { progress: string; note: string | null; at: string }[];
};
export type TrackResult =
  | { ok: true; problem: TrackedProblem }
  | { ok: false; error: string };

const STEPS = ["reported", "assigned", "in_progress", "resolved"] as const;

const control =
  "w-full rounded-2xl border border-line bg-card px-4 py-3.5 text-[16px] text-foreground outline-none transition-colors placeholder:text-foreground/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Result({ p }: { p: TrackedProblem }) {
  const closed = p.progress === "closed";
  const current = closed ? STEPS.length : Math.max(0, STEPS.indexOf(p.progress as never));

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[2rem] border border-line bg-card p-6 shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] sm:p-9"
    >
      <p className="font-mono text-sm font-bold text-brand">{p.code}</p>
      <h2 className="mt-2 font-heading text-2xl font-extrabold sm:text-3xl">
        {p.title}
      </h2>
      <p className="mt-2 text-sm text-muted">
        {[p.category, p.place].filter(Boolean).join(" · ")} · Reported on{" "}
        {fmt(p.submittedAt)}
      </p>

      {/* Review state */}
      {p.review === "pending" && (
        <p className="mt-6 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          <span className="font-extrabold">Under review.</span> Our team is
          checking the details of your report. You will get an email when this
          changes.
        </p>
      )}
      {p.review === "rejected" && (
        <p className="mt-6 rounded-2xl bg-foreground/5 px-4 py-3 text-sm font-semibold">
          <span className="font-extrabold">Not taken forward.</span> After
          review, we could not take this report forward at this time. Thank you
          for telling us about it.
        </p>
      )}

      {p.review === "verified" && (
        <>
          <p className="mt-6 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <span className="font-extrabold">Verified.</span> Your report has
            been checked by our team
            {p.isPublic ? " and is shown on the website." : "."}
          </p>

          {/* Progress */}
          <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Progress">
            {STEPS.map((s, i) => {
              const done = i < current || (i === current && s === "resolved");
              const active = i === current && !closed;
              return (
                <li key={s} className="text-center">
                  <div className="relative flex items-center justify-center">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-extrabold ${
                        done
                          ? "border-brand bg-brand text-white"
                          : active
                            ? "border-brand bg-white text-brand"
                            : "border-line bg-white text-foreground/35"
                      }`}
                      aria-current={active ? "step" : undefined}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                  </div>
                  <p
                    className={`mt-2 text-xs font-bold ${
                      done || active ? "text-foreground" : "text-foreground/40"
                    }`}
                  >
                    {PROBLEM_STATUS_LABEL[s]}
                  </p>
                </li>
              );
            })}
          </ol>
          {closed && (
            <p className="mt-4 text-center text-sm font-bold text-muted">
              This report is now closed.
            </p>
          )}

          {/* Public updates from the team */}
          {p.updates.length > 0 && (
            <div className="mt-9">
              <h3 className="font-heading text-lg font-extrabold">Updates</h3>
              <ul className="mt-4 space-y-4 border-l-2 border-line pl-5">
                {[...p.updates].reverse().map((u, i) => (
                  <li key={`${u.at}-${i}`} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[1.62rem] top-1.5 h-3 w-3 rounded-full bg-brand"
                    />
                    <p className="text-sm font-bold">
                      {PROBLEM_STATUS_LABEL[u.progress] ?? u.progress}
                      <span className="ml-2 font-semibold text-muted">
                        {fmt(u.at)}
                      </span>
                    </p>
                    {u.note && (
                      <p className="mt-1 text-[15px] leading-relaxed text-foreground/85">
                        {u.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

export default function TrackForm({
  lookup,
}: {
  lookup: (code: string, email: string) => Promise<TrackResult>;
}) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TrackedProblem | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await lookup(code, email);
      if (res.ok) setResult(res.problem);
      else setError(res.error);
    } catch {
      setError("Network problem. Please check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <div>
      <form
        onSubmit={onSubmit}
        noValidate
        className="rounded-[2rem] border border-line bg-card p-6 shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] sm:p-8"
      >
        <div className="grid gap-5">
          <div>
            <label htmlFor="track-code" className="mb-2 block text-sm font-bold">
              Problem ID <span className="text-brand">*</span>
            </label>
            <input
              id="track-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PRB-1A2B3C4D"
              maxLength={12}
              autoComplete="off"
              className={`${control} font-mono tracking-wider`}
            />
          </div>
          <div>
            <label htmlFor="track-email" className="mb-2 block text-sm font-bold">
              Email address <span className="text-brand">*</span>
            </label>
            <input
              id="track-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className={control}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}

        <div className="mt-6">
          <Button type="submit" arrow disabled={busy || !code || !email}>
            {busy ? "Checking…" : "Check status"}
          </Button>
        </div>
      </form>

      <div className="mt-8" aria-live="polite">
        {result && <Result p={result} />}
      </div>

      <p className="mt-8 text-sm text-muted">
        Have a new problem to report?{" "}
        <a
          href="/submit-problem"
          className="font-bold text-brand underline-offset-4 hover:underline"
        >
          Submit a problem
        </a>
      </p>
    </div>
  );
}