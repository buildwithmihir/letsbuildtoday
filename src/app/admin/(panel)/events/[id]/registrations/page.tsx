import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, requireAdmin } from "@/lib/admin";
import { REG_STATUSES, REG_STATUS_LABEL } from "@/lib/event-reg";
import { fmtDateTime } from "@/lib/events";
import RegistrationsTable, {
  type ActionResult,
  type RegRow,
} from "@/components/admin/RegistrationsTable";

export const metadata: Metadata = { title: "Event registrations" };

const PAGE_SIZE = 25;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function RegistrationsPage({ params, searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  await requireAdmin();

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();

  // as this admin: RLS only returns events they manage
  const { data: event } = await supabase
    .from("events")
    .select("id, title, slug, starts_at, capacity, registration_enabled")
    .eq("id", id)
    .maybeSingle();
  if (!event) notFound();

  // ---------- Server action: change one registration's status ----------
  async function setStatus(regId: string, status: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(regId))) return { ok: false, error: "Invalid request." };
    if (!(REG_STATUSES as readonly string[]).includes(status)) {
      return { ok: false, error: "Invalid status." };
    }

    const db = await createClient();
    const { data, error } = await db
      .from("event_registrations")
      .update({ status })
      .eq("id", regId)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("registration status failed:", error.message);
      return { ok: false, error: "Could not save, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: `event_registration.${status}`,
      table_name: "event_registrations",
      record_id: regId,
    });

    revalidatePath(`/admin/events/${id}/registrations`);
    return { ok: true };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const status = (REG_STATUSES as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("event_registrations")
    .select(
      "id, reg_code, full_name, email, phone, city, organisation, age, guardian, notes, status, created_at",
      { count: "exact" }
    )
    .eq("event_id", id)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (status) query = query.eq("status", status);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) {
    query = query.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,reg_code.ilike.%${term}%,phone.ilike.%${term}%`
    );
  }

  const count = (s?: string) => {
    let c = supabase
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id);
    if (s) c = c.eq("status", s);
    return c;
  };

  const [{ data, count: total }, all, registered, attended, cancelled] = await Promise.all([
    query,
    count(),
    count("registered"),
    count("attended"),
    count("cancelled"),
  ]);

  const rows: RegRow[] = (data ?? []).map((r) => {
    const g = r.guardian as { name?: string; phone?: string } | null;
    return {
      id: r.id,
      code: r.reg_code,
      name: r.full_name,
      email: r.email,
      phone: r.phone ?? "",
      city: r.city ?? "",
      organisation: r.organisation ?? "",
      age: r.age ?? null,
      guardian: g ? `${g.name ?? ""} (${g.phone ?? ""})` : "",
      notes: r.notes ?? "",
      status: r.status,
      createdAt: fmtDateTime(r.created_at),
    };
  });

  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = Boolean(q || status);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/events/${id}/registrations?${s}` : `/admin/events/${id}/registrations`;
  };

  const exportParams = new URLSearchParams({ event: id });
  if (status) exportParams.set("status", status);
  if (q) exportParams.set("q", q);

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    ...REG_STATUSES.map((s) => ({
      key: s,
      label: REG_STATUS_LABEL[s],
      n: (s === "registered" ? registered : s === "attended" ? attended : cancelled).count ?? 0,
    })),
  ];

  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin/events" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
        ← All events
      </Link>
      <p className="eyebrow mt-5 text-brand">Registrations</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        {event.title}
      </h1>
      <p className="mt-3 text-muted">
        {fmtDateTime(event.starts_at)}
        {event.capacity ? ` · capacity ${event.capacity}` : ""}
        {!event.registration_enabled ? " · registration is switched off for this event" : ""}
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

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Search name, email, phone or registration ID" className={control} />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            Apply
          </button>
          {filtered && (
            <Link
              href={link({ q: "", status: "", page: "" })}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {totalCount === 0
            ? "No registrations"
            : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, totalCount)} of ${totalCount}`}
        </p>
        <a
          href={`/api/admin/event-registrations-export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {filtered ? "No registrations match these filters." : "No one has registered yet."}
            </p>
          </div>
        ) : (
          <RegistrationsTable
            key={`${status}-${q}-${page}`}
            rows={rows}
            statuses={REG_STATUSES.map((s) => ({ value: s, label: REG_STATUS_LABEL[s] }))}
            setStatus={setStatus}
          />
        )}
      </div>

      {totalPages > 1 && (
        <nav className="mt-6 flex items-center justify-between" aria-label="Pagination">
          {page > 1 ? (
            <Link href={link({ page: String(page - 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm font-semibold text-muted">Page {page} of {totalPages}</span>
          {page < totalPages ? (
            <Link href={link({ page: String(page + 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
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