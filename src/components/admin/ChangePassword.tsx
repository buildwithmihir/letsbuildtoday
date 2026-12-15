"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type AccountResult = { ok: boolean; error?: string };

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-3 pr-20 text-[16px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  help,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  help?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={help ? `${id}-help` : undefined}
          className={control}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-pressed={show}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-3 py-1 text-sm font-bold text-foreground/70 transition-colors hover:text-brand"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {help && (
        <p id={`${id}-help`} className="mt-1.5 text-xs text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export default function ChangePassword({
  email,
  change,
}: {
  email: string;
  change: (current: string, next: string) => Promise<AccountResult>;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setDone(false);

    if (next.length < 10) {
      setError("The new password must be at least 10 characters.");
      return;
    }
    if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      setError("Use at least one letter and one number.");
      return;
    }
    if (next !== again) {
      setError("The two new passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res = await change(current, next);
      if (res.ok) {
        // sign this account out of every OTHER device (this one stays signed in)
        await createClient()
          .auth.signOut({ scope: "others" })
          .catch(() => undefined);
        setCurrent("");
        setNext("");
        setAgain("");
        setDone(true);
      } else {
        setError(res.error ?? "Could not change the password.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-[1.5rem] border border-line bg-card p-6 sm:p-8"
    >
      {/* helps password managers save the right account */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />

      <PasswordInput
        id="current-password"
        label="Current password"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
      />
      <PasswordInput
        id="new-password"
        label="New password"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        help="At least 10 characters, with a letter and a number."
      />
      <PasswordInput
        id="confirm-password"
        label="Repeat the new password"
        value={again}
        onChange={setAgain}
        autoComplete="new-password"
      />

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="text-sm font-semibold text-emerald-700">
          Your password has been changed. Other devices have been signed out.
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !current || !next || !again}
        className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}