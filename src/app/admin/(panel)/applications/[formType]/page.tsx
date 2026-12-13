import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { FORM_LABELS, getActiveChapters, isFormType } from "@/lib/chapter";
import { FORM_FIELDS, type FormKey } from "@/lib/validators";
import ApplicationsTable, {
  type AppRow,
} from "@/components/admin/ApplicationsTable";

export const metadata: Metadata = { title: "Applications" };

const PAGE_SIZE = 20;
const STATUSES = ["pending", "shortlisted", "approved", "rejected"];
const TABS: FormKey[] = ["student", "volunteer", "ambassador"];

type Props = {
  params: Promise<{ formType: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ApplicationsPage({ params, searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  await requireAdmin();

  const { formType } = await params;
  if (!isFormType(formType)) notFound();

  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const statusRaw = one(sp.status);
  const status = STATUSES.includes(statusRaw) ? statusRaw : "";
  const chapters = await getActiveChapters();
  const chapterRaw = one(sp.chapter);
  const chapter = chapters.some((c) => c.id === chapterRaw) ? chapterRaw : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;

  // This runs as the logged-in admin, so RLS only returns rows they may see.
  let query = supabase
    .from("applications")
    .select(
      "id, application_code, status, full_name, email, phone, referral_code, data, admin_remarks, created_at, reviewed_at, chapters(name)",
      { count: "exact" }
    )
    .eq("form_type", formType)
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (status) query = query.eq("status", status);
  if (chapter) query = query.eq("chapter_id", chapter);
  const term = q.replace(/[%,()*\\"':;]/g, " ").trim();
  if (term) {
    query = query.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%,application_code.ilike.%${term}%,phone.ilike.%${term}%`
    );
  }

  const { data, count } = await query;
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const rows: AppRow[] = (data ?? []).map((r) => {
    const ch = Array.isArray(r.chapters) ? r.chapters[0] : r.chapters;
    return {
      id: r.id,
      code: r.application_code,
      status: r.status,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone ?? "",
      chapter: ch?.name ?? "-",
      referral: r.referral_code,
      remarks: r.admin_remarks ?? "",
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
      data: (r.data ?? {}) as Record<string, unknown>,
    };
  });

  // labels for the answers shown in the detail panel
  const hidden = new Set(["full_name", "email", "phone", "referral_code"]);
  const fields = FORM_FIELDS[formType]
    .filter((f) => !hidden.has(f.name))
    .map((f) => ({ name: f.name, label: f.label.replace(" (optional)", "") }));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = {
      q,
      status,
      chapter,
      page: String(page),
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "?";
  };

  const exportParams = new URLSearchParams({ form: formType });
  if (status) exportParams.set("status", status);
  if (chapter) exportParams.set("chapter", chapter);
  if (q) exportParams.set("q", q);

  const filtered = Boolean(q || status || chapter);
  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Applications</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        {FORM_LABELS[formType]}
      </h1>

      {/* Form tabs */}
      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Application type">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/applications/${t}`}
            role="tab"
            aria-selected={t === formType}
            className={`rounded-full border px-5 py-2 text-sm font-bold transition-colors ${
              t === formType
                ? "border-foreground bg-foreground text-white"
                : "border-line bg-card hover:border-brand hover:text-brand"
            }`}
          >
            {FORM_LABELS[t]}
          </Link>
        ))}
      </div>

      {/* Filters (plain GET form: works without JavaScript) */}
      <form
        method="get"
        className="mt-6 grid gap-3 md:grid-cols-[1fr_170px_210px_auto]"
      >
        <div>
          <label htmlFor="q" className="sr-only">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search name, email, phone or reference"
            className={control}
          />
        </div>
        <div>
          <label htmlFor="status" className="sr-only">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className={control}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="chapter" className="sr-only">
            Chapter
          </label>
          <select id="chapter" name="chapter" defaultValue={chapter} className={control}>
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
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
              href={`/admin/applications/${formType}`}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      {/* Summary + export */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">
          {total === 0
            ? "No applications"
            : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, total)} of ${total}`}
        </p>
        <a
          href={`/api/admin/export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {filtered ? "No applications match these filters." : "No applications yet."}
            </p>
            <p className="mt-2 text-muted">
              {filtered
                ? "Try clearing the search or changing the filters."
                : "They will appear here as soon as someone applies."}
            </p>
          </div>
        ) : (
          <ApplicationsTable
            key={`${formType}-${page}-${status}-${chapter}-${q}`}
            rows={rows}
            fields={fields}
          />
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <nav
          className="mt-6 flex items-center justify-between"
          aria-label="Pagination"
        >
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