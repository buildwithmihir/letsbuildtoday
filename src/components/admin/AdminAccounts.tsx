"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type AdminActionResult = { ok: boolean; error?: string; password?: string };
export type AdminRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  chapterName: string;
  active: boolean;
  isMe: boolean;
};
export type CreateAdminInput = {
  email: string;
  fullName: string;
  role: string;
  chapterId: string;
};

type Props = {
  admins: AdminRow[];
  chapters: { id: string; name: string; level: string }[];
  create: (input: CreateAdminInput) => Promise<AdminActionResult>;
  setActive: (id: string, active: boolean) => Promise<AdminActionResult>;
  reset: (id: string) => Promise<AdminActionResult>;
};

const ROLES = [
  { value: "chapter_admin", label: "Chapter Admin (district or city)" },
  { value: "state_admin", label: "State Admin" },
  { value: "national_admin", label: "National Admin" },
  { value: "super_admin", label: "Super Admin" },
];

const control =
  "w-full rounded-xl border border-line bg-card px-4 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

type Shown = { title: string; email: string; password: string };

export default function AdminAccounts({
  admins,
  chapters,
  create,
  setActive,
  reset,
}: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("chapter_admin");
  const [chapterId, setChapterId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);
  const [copied, setCopied] = useState(false);
  const [rowBusy, setRowBusy] = useState("");
  const [confirmReset, setConfirmReset] = useState("");

  const needsChapter = role === "state_admin" || role === "chapter_admin";
  const options = chapters.filter((c) =>
    role === "state_admin" ? c.level === "state" : c.level === "district" || c.level === "city"
  );

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard not available: the password is still visible on screen
    }
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setShown(null);
    try {
      const res = await create({
        email,
        fullName,
        role,
        chapterId: needsChapter ? chapterId : "",
      });
      if (res.ok && res.password) {
        setShown({
          title: "Account created",
          email: email.trim().toLowerCase(),
          password: res.password,
        });
        setEmail("");
        setFullName("");
        setChapterId("");
        router.refresh();
      } else {
        setError(res.error ?? "Could not create the account.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setBusy(false);
  };

  const toggle = async (row: AdminRow) => {
    if (rowBusy) return;
    setRowBusy(row.id);
    setError("");
    try {
      const res = await setActive(row.id, !row.active);
      if (res.ok) router.refresh();
      else setError(res.error ?? "Could not save.");
    } catch {
      setError("Network problem. Please try again.");
    }
    setRowBusy("");
  };

  const doReset = async (row: AdminRow) => {
    if (rowBusy) return;
    setRowBusy(row.id);
    setError("");
    setShown(null);
    try {
      const res = await reset(row.id);
      if (res.ok && res.password) {
        setShown({
          title: "New password set",
          email: row.email,
          password: res.password,
        });
      } else {
        setError(res.error ?? "Could not reset the password.");
      }
    } catch {
      setError("Network problem. Please try again.");
    }
    setConfirmReset("");
    setRowBusy("");
  };

  return (
    <div className="space-y-8">
      {shown && (
        <div
          role="status"
          className="rounded-[1.5rem] border border-emerald-300 bg-emerald-50 p-6"
        >
          <p className="font-heading text-lg font-extrabold text-emerald-900">
            {shown.title}
          </p>
          <p className="mt-1 text-sm text-emerald-900">
            Share these details privately. <strong>The password is shown only
            once</strong> and cannot be viewed again (you can set a new one anytime).
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Email
              </dt>
              <dd className="mt-1 break-all font-semibold">{shown.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Password
              </dt>
              <dd className="mt-1 flex items-center gap-3">
                <span className="rounded-lg bg-white px-3 py-1.5 font-mono text-base font-extrabold tracking-wider">
                  {shown.password}
                </span>
                <button
                  type="button"
                  onClick={() => copy(shown.password)}
                  className="rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-bold"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => setShown(null)}
            className="mt-4 text-sm font-bold text-emerald-900 underline underline-offset-2"
          >
            I have saved it, hide this
          </button>
        </div>
      )}

      {/* Create */}
      <form
        onSubmit={onCreate}
        className="rounded-[1.5rem] border border-line bg-card p-6"
      >
        <h3 className="font-heading text-xl font-extrabold">Add an administrator</h3>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="a-name" className="mb-2 block text-sm font-bold">
              Full name
            </label>
            <input
              id="a-name"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="a-email" className="mb-2 block text-sm font-bold">
              Email address
            </label>
            <input
              id="a-email"
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={control}
            />
          </div>
          <div>
            <label htmlFor="a-role" className="mb-2 block text-sm font-bold">
              Role
            </label>
            <select
              id="a-role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setChapterId("");
              }}
              className={control}
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          {needsChapter && (
            <div>
              <label htmlFor="a-chapter" className="mb-2 block text-sm font-bold">
                Chapter
              </label>
              <select
                id="a-chapter"
                required
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className={control}
              >
                <option value="">Select…</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <p className="mt-4 text-sm text-muted">
          A State or Chapter Admin can only see and manage their own chapter
          (a State Admin also manages the chapters directly under it). A random
          password is created for the new account.
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || fullName.trim().length < 2 || !email || (needsChapter && !chapterId)}
          className="mt-5 rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>

      {/* List */}
      <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th className="px-5 py-3.5 font-bold">Administrator</th>
              <th className="px-5 py-3.5 font-bold">Role</th>
              <th className="px-5 py-3.5 font-bold">Chapter</th>
              <th className="px-5 py-3.5 font-bold">Status</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id} className="border-b border-line/60 last:border-0">
                <td className="px-5 py-3.5">
                  <p className="font-bold">
                    {a.name}
                    {a.isMe && (
                      <span className="ml-2 rounded-full bg-foreground/10 px-2 py-0.5 text-xs font-bold">
                        You
                      </span>
                    )}
                  </p>
                  <p className="text-muted">{a.email}</p>
                </td>
                <td className="px-5 py-3.5 font-semibold">{a.roleLabel}</td>
                <td className="px-5 py-3.5">{a.chapterName}</td>
                <td className="px-5 py-3.5">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      a.active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-foreground/10 text-foreground/60"
                    }`}
                  >
                    {a.active ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {confirmReset === a.id ? (
                      <>
                        <button
                          type="button"
                          disabled={rowBusy === a.id}
                          onClick={() => doReset(a)}
                          className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                        >
                          {rowBusy === a.id ? "Saving…" : "Yes, set new password"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset("")}
                          className="rounded-full border border-line px-4 py-1.5 text-sm font-bold"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(a.id)}
                          className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand"
                        >
                          New password
                        </button>
                        <button
                          type="button"
                          disabled={a.isMe || rowBusy === a.id}
                          onClick={() => toggle(a)}
                          title={a.isMe ? "You cannot deactivate yourself" : undefined}
                          className="rounded-full border border-line px-4 py-1.5 text-sm font-bold hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {a.active ? "Deactivate" : "Activate"}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}