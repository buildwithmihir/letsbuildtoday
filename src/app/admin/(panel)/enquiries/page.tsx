import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, requireAdmin } from "@/lib/admin";
import { ENQUIRY_KINDS, ENQUIRY_STATUS_LABEL } from "@/lib/contact";
import { fmtDateTime } from "@/lib/events";
import EnquiriesManager, {
  type ActionResult,
  type EnquiryRow,
} from "@/components/admin/EnquiriesManager";

export const metadata: Metadata = { title: "Enquiries" };

const PAGE_SIZE = 20;
const STATUSES = ["new", "in_progress", "resolved"];
const KINDS = ENQUIRY_KINDS.map((k) => k.value as string);
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function EnquiriesAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  await requireAdmin();
  const supabase = await createClient();

  // ---------- Server action: status and remarks ----------
  async function updateEnquiry(id: string, status: string, remarks: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };
    if (!STATUSES.includes(status)) return { ok: false, error: "Invalid status." };
    const note = String(remarks ?? "").trim();
    if (note.length > 2000) return { ok: false, error: "The remarks are too long (max 2000)." };

    // RLS only lets an admin change enquiries of chapters they manage
    const db = await createClient();
    const { data, error } = await db
      .from("enquiries")
      .update({ status, admin_remarks: note || null })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("update enquiry failed:", error.message);
      return { ok: false, error: "Could not save, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: `enquiry.${status}`,
      table_name: "enquiries",
      record_id: id,
    });

    revalidatePath("/admin/enquiries");
    return { ok: true };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const kind = KINDS.includes(one(sp.kind)) ? one(sp.kind) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("enquiries")
    .select(
      "id, enq_code, kind, name, email, phone, organisation, subject, message, status, admin_remarks, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (kind) query = query.eq("kind", kind);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) {
    query = query.or(
      `name.ilike.%${term}%,email.ilike.%${term}%,enq_code.ilike.%${term}%,subject.ilike.%${term}%,organisation.ilike.%${term}%`
    );
  }

  const count = (s?: string) => {
    let c = supabase.from("enquiries").select("id", { count: "exact", head: true });
    if (s) c = c.eq("status", s);
    return c;
  };
  const [{ data, count: total }, all, fresh, progress, resolved] = await Promise.all([
    query,
    count(),
    count("new"),
    count("in_progress"),
    count("resolved"),
  ]);

  const rows: EnquiryRow[] = (data ?? []).map((r) => ({
    id: r.id,
    code: r.enq_code,
    kind: r.kind,
    name: r.name,
    email: r.email,
    phone: r.phone ?? "",
    organisation: r.organisation ?? "",
    subject: r.subject ?? "",
    message: r.message,
    status: r.status,
    remarks: r.admin_remarks ?? "",
    createdAt: fmtDateTime(r.created_at),
  }));

  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = Boolean(q || kind);

    const exportParams = new URLSearchParams();
  if (q) exportParams.set("q", q);
  if (status) exportParams.set("status", status);
  if (kind) exportParams.set("kind", kind);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, kind, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/enquiries?${s}` : "/admin/enquiries";
  };

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    { key: "new", label: "New", n: fresh.count ?? 0 },
    { key: "in_progress", label: "In progress", n: progress.count ?? 0 },
    { key: "resolved", label: "Resolved", n: resolved.count ?? 0 },
  ];

  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Enquiries</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Messages and enquiries
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Messages from the Contact page and partnership enquiries. Reply by
        email, then mark the enquiry as resolved.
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

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_210px_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Search name, email, organisation, subject or ID" className={control} />
        </div>
        <div>
          <label htmlFor="kind" className="sr-only">Type</label>
          <select id="kind" name="kind" defaultValue={kind} className={control}>
            <option value="">All types</option>
            {ENQUIRY_KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">Apply</button>
          {filtered && (
            <Link href={link({ q: "", kind: "", page: "" })} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:border-brand hover:text-brand">
              Clear
            </Link>
          )}
        </div>
      </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {totalCount === 0
            ? "No enquiries"
            : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, totalCount)} of ${totalCount}`}
        </p>
        <a
          href={`/api/admin/enquiries-export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {filtered || status ? "No enquiries match these filters." : "No messages yet."}
            </p>
          </div>
        ) : (
          <EnquiriesManager
            key={`${status}-${kind}-${q}-${page}`}
            rows={rows}
            kinds={[...ENQUIRY_KINDS]}
            statuses={STATUSES.map((s) => ({ value: s, label: ENQUIRY_STATUS_LABEL[s] }))}
            update={updateEnquiry}
          />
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