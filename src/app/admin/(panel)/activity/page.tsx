import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTopAdmin, requireAdmin } from "@/lib/admin";
import { fmtDateTime } from "@/lib/events";

export const metadata: Metadata = { title: "Activity log" };

const PAGE_SIZE = 30;

// quick filters (the action names start with these words)
const QUICK = [
  "application",
  "problem",
  "idea",
  "event",
  "gallery",
  "announcement",
  "partner",
  "sector",
  "person",
  "chapter",
  "admin",
  "content",
  "referral",
  "export",
];

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function short(details: unknown): string {
  if (!details || typeof details !== "object") return "-";
  const s = JSON.stringify(details);
  if (s === "{}") return "-";
  return s.length > 140 ? `${s.slice(0, 140)}…` : s;
}

export default async function ActivityPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Activity log</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Who did what
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can see the activity log.
        </p>
      </div>
    );
  }

  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 40);
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

  // as the admin: RLS lets only top admins read this table
  const supabase = await createClient();
  let query = supabase
    .from("activity_logs")
    .select("id, actor_id, action, table_name, record_id, details, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (term) query = query.ilike("action", `%${term}%`);

  const { data, count } = await query;
  const rows = data ?? [];
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // the names of the people who acted (profiles of other admins are not
  // readable by a National Admin, so this one lookup uses the server key)
  const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: people } = ids.length
    ? await createAdminClient().from("profiles").select("id, full_name").in("id", ids)
    : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name]));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/activity?${s}` : "/admin/activity";
  };

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Activity log</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Who did what
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Every change an administrator makes is written here with the time and
        the person. Use it to check who approved, published or exported something.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href={link({ q: "", page: "" })}
          className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
            !term
              ? "border-foreground bg-foreground text-white"
              : "border-line bg-card hover:border-brand hover:text-brand"
          }`}
        >
          All
        </Link>
        {QUICK.map((w) => (
          <Link
            key={w}
            href={link({ q: w, page: "" })}
            className={`rounded-full border px-4 py-2 text-sm font-bold capitalize transition-colors ${
              term === w
                ? "border-foreground bg-foreground text-white"
                : "border-line bg-card hover:border-brand hover:text-brand"
            }`}
          >
            {w}
          </Link>
        ))}
      </div>

      <form method="get" className="mt-5 flex flex-wrap gap-3">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="sr-only">
            Search the action
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search an action, for example problem.update"
            className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark"
        >
          Search
        </button>
      </form>

      <p className="mt-5 text-sm font-semibold text-muted">
        {total === 0
          ? "No activity"
          : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, total)} of ${total}`}
      </p>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">Nothing here yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-card">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-3.5 font-bold">When</th>
                  <th className="px-5 py-3.5 font-bold">Who</th>
                  <th className="px-5 py-3.5 font-bold">Action</th>
                  <th className="px-5 py-3.5 font-bold">Record</th>
                  <th className="px-5 py-3.5 font-bold">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/60 align-top last:border-0">
                    <td className="whitespace-nowrap px-5 py-3.5 text-muted">
                      {fmtDateTime(r.created_at)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold">
                      {r.actor_id ? (nameOf.get(r.actor_id) ?? "Unknown") : "-"}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-foreground/10 px-2.5 py-1 font-mono text-xs font-bold">
                        {r.action}
                      </span>
                    </td>
                    <td className="max-w-[200px] break-all px-5 py-3.5 font-mono text-xs text-muted">
                      {r.table_name ? `${r.table_name}` : "-"}
                      {r.record_id ? ` · ${String(r.record_id).slice(0, 13)}` : ""}
                    </td>
                    <td className="max-w-[320px] break-words px-5 py-3.5 font-mono text-xs text-muted">
                      {short(r.details)}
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