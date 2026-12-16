import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { fmtDateTime } from "@/lib/events";

export const metadata: Metadata = { title: "Email log" };

const PAGE_SIZE = 30;
const STATUSES = ["sent", "failed", "skipped"];

const STATUS_STYLE: Record<string, string> = {
  sent: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
  skipped: "bg-amber-100 text-amber-800",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function EmailLogPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  await requireAdmin();
  const supabase = await createClient();

  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

  // as the admin: RLS only returns emails of chapters they manage
  let query = supabase
    .from("email_logs")
    .select("id, to_email, template, subject, status, error, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (term) query = query.or(`to_email.ilike.%${term}%,template.ilike.%${term}%`);

  const count = (s?: string) => {
    let c = supabase.from("email_logs").select("id", { count: "exact", head: true });
    if (s) c = c.eq("status", s);
    return c;
  };

  const [{ data, count: total }, all, sent, failed, skipped] = await Promise.all([
    query,
    count(),
    count("sent"),
    count("failed"),
    count("skipped"),
  ]);

  const rows = data ?? [];
  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/emails?${s}` : "/admin/emails";
  };

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    { key: "sent", label: "Sent", n: sent.count ?? 0 },
    { key: "failed", label: "Failed", n: failed.count ?? 0 },
    { key: "skipped", label: "Skipped", n: skipped.count ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Email log</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Emails sent by the website
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Confirmation and status emails. <strong>Skipped</strong> means the email
        key is not set, <strong>Failed</strong> means the email service refused it
        (the reason is shown).
      </p>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={link({ status: t.key, page: "" })}
            role="tab"
            aria-selected={t.key === status}
            className={`rounded-full border px-5 py-2 text-sm font-bold transition-colors ${
              t.key === status
                ? "border-foreground bg-foreground text-white"
                : "border-line bg-card hover:border-brand hover:text-brand"
            }`}
          >
            {t.label} <span className="opacity-70">({t.n})</span>
          </Link>
        ))}
      </div>

      <form method="get" className="mt-5 flex flex-wrap gap-3">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="sr-only">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search by email address or template"
            className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark"
        >
          Search
        </button>
        {q && (
          <Link
            href={link({ q: "", page: "" })}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:border-brand hover:text-brand"
          >
            Clear
          </Link>
        )}
      </form>

      <p className="mt-5 text-sm font-semibold text-muted">
        {totalCount === 0
          ? "No emails"
          : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, totalCount)} of ${totalCount}`}
      </p>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">No emails yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3.5 font-bold">When</th>
                  <th className="px-5 py-3.5 font-bold">To</th>
                  <th className="px-5 py-3.5 font-bold">Email</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/60 align-top last:border-0">
                    <td className="whitespace-nowrap px-5 py-3.5 text-muted">
                      {fmtDateTime(r.created_at)}
                    </td>
                    <td className="break-all px-5 py-3.5 font-semibold">{r.to_email}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold">{r.subject}</p>
                      <p className="font-mono text-xs text-muted">{r.template}</p>
                      {r.error && (
                        <p className="mt-1 text-xs font-semibold text-red-600">{r.error}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                          STATUS_STYLE[r.status] ?? "bg-line"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-between" aria-label="Pagination">
          {page > 1 ? (
            <Link
              href={link({ page: String(page - 1) })}
              className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
            >
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm font-semibold text-muted">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={link({ page: String(page + 1) })}
              className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
            >
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}