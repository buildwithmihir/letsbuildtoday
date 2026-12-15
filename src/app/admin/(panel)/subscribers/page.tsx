import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isTopAdmin, requireAdmin } from "@/lib/admin";
import { fmtDate } from "@/lib/events";

export const metadata: Metadata = { title: "Subscribers" };

const PAGE_SIZE = 25;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function SubscribersPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Newsletter</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Subscribers
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can see the newsletter list.
        </p>
      </div>
    );
  }

  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const status = ["subscribed", "unsubscribed"].includes(one(sp.status)) ? one(sp.status) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const supabase = await createClient();

  let query = supabase
    .from("newsletter_subscribers")
    .select("id, email, status, source, subscribed_at, unsubscribed_at", { count: "exact" })
    .order("subscribed_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) query = query.ilike("email", `%${term}%`);

  const count = (s?: string) => {
    let c = supabase.from("newsletter_subscribers").select("id", { count: "exact", head: true });
    if (s) c = c.eq("status", s);
    return c;
  };
  const [{ data, count: total }, all, active, gone] = await Promise.all([
    query,
    count(),
    count("subscribed"),
    count("unsubscribed"),
  ]);

  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/subscribers?${s}` : "/admin/subscribers";
  };

  const exportParams = new URLSearchParams();
  if (status) exportParams.set("status", status);
  if (q) exportParams.set("q", q);

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    { key: "subscribed", label: "Subscribed", n: active.count ?? 0 },
    { key: "unsubscribed", label: "Unsubscribed", n: gone.count ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow text-brand">Newsletter</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Subscribers
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        People who signed up for email updates. Export the list to send a
        newsletter with your email tool. Only send to people who are Subscribed.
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

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <form method="get" className="flex flex-1 flex-wrap gap-3">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="min-w-[220px] flex-1">
            <label htmlFor="q" className="sr-only">Search</label>
            <input id="q" name="q" defaultValue={q} placeholder="Search email" className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15" />
          </div>
          <button type="submit" className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">Search</button>
          {q && (
            <Link href={link({ q: "", page: "" })} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:border-brand hover:text-brand">Clear</Link>
          )}
        </form>
        <a
          href={`/api/admin/subscribers-export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {(data ?? []).length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {q || status ? "No subscribers match these filters." : "No subscribers yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3.5 font-bold">Email</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold">Source</th>
                  <th className="px-5 py-3.5 font-bold">Subscribed</th>
                </tr>
              </thead>
              <tbody>
                {(data ?? []).map((s) => (
                  <tr key={s.id} className="border-b border-line/60 last:border-0">
                    <td className="break-all px-5 py-3.5 font-semibold">{s.email}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                          s.status === "subscribed"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-foreground/10 text-foreground/70"
                        }`}
                      >
                        {s.status === "subscribed" ? "Subscribed" : "Unsubscribed"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-muted">{s.source ?? "-"}</td>
                    <td className="px-5 py-3.5 text-muted">
                      {fmtDate(s.subscribed_at)}
                      {s.unsubscribed_at && <span className="block text-xs">left {fmtDate(s.unsubscribed_at)}</span>}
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
            <Link href={link({ page: String(page - 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">← Previous</Link>
          ) : (
            <span />
          )}
          <span className="text-sm font-semibold text-muted">Page {page} of {totalPages}</span>
          {page < totalPages ? (
            <Link href={link({ page: String(page + 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">Next →</Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}