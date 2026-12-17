"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Logo } from "@/components/layout/Navbar";
import { createClient } from "@/lib/supabase/client";

const control =
  "w-full rounded-2xl border border-line bg-card px-4 py-3.5 text-[16px] text-foreground outline-none transition-colors placeholder:text-foreground/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    params.get("error") === "no-access"
      ? "Please sign in with an account that has access."
      : "",
  );

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError || !data.user) {
      setError(
        authError?.message
          ? `Sign in failed: ${authError.message}`
          : "Incorrect email or password.",
      );
      setBusy(false);
      return;
    }

    // a valid login is not enough: the account must be an active admin ...
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.is_active) {
      router.replace("/admin/dashboard");
      router.refresh();
      return;
    }

    // ... or an active volunteer scanner, who only sees the scan page
    const { data: scanner } = await supabase
      .from("scanner_accounts")
      .select("is_active")
      .eq("id", data.user.id)
      .maybeSingle();

    if (scanner?.is_active) {
      router.replace("/admin/scan");
      router.refresh();
      return;
    }

    await supabase.auth.signOut();
    setError("This account does not have access.");
    setBusy(false);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="w-full max-w-md">
      <h1 className="font-heading text-4xl font-extrabold">Admin sign in</h1>
      <p className="mt-2 text-muted">
        Sign in to manage chapters, applications and website content, or to scan
        entry passes at an event.
      </p>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-8 space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-bold">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={control}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-bold">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${control} pr-20`}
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
        </div>
      </div>

      <button
        type="submit"
        disabled={busy || !email || !password}
        className="mt-8 w-full rounded-full bg-brand px-6 py-4 text-[16px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(226,89,15,0.7)] transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-foreground p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <span
          aria-hidden="true"
          className="absolute -bottom-32 -right-24 h-[26rem] w-[26rem] rounded-full bg-sun/90"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-16 -right-8 h-[16rem] w-[16rem] rounded-full bg-brand"
        />
        <Logo light />
        <motion.div
          className="relative max-w-md"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="eyebrow text-sun">Admin panel</p>
          <p className="mt-4 font-heading text-5xl font-extrabold leading-[1.02] tracking-[-0.04em]">
            Keep the movement moving.
          </p>
        </motion.div>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center px-6 py-16">
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
