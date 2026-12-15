import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/email/send";
import { buildProblemEmail } from "@/lib/email/templates";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";
import ProblemsManager, {
  type FilesResult,
  type ActionResult,
  type ProblemRow,
  type UpdateInput,
  type UpdateResult,
} from "@/components/admin/ProblemsManager";

export const metadata: Metadata = { title: "Problems" };

const PAGE_SIZE = 20;
const REVIEWS = ["pending", "verified", "rejected"];
const PROGRESS = ["reported", "assigned", "in_progress", "resolved", "closed"];
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ProblemsAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const top = isTopAdmin(admin.role);
  const supabase = await createClient();

  // ---------- Server action: save the review of one problem ----------
  async function updateProblem(input: UpdateInput): Promise<UpdateResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const id = String(input?.id ?? "");
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };

    const reviewIn = String(input.review ?? "");
    const progressIn = String(input.progress ?? "");
    if (!REVIEWS.includes(reviewIn)) return { ok: false, error: "Choose a review status." };
    if (!PROGRESS.includes(progressIn)) return { ok: false, error: "Choose a progress status." };

    const chapterIn = input.chapterId ? String(input.chapterId) : null;
    if (chapterIn !== null && !UUID.test(chapterIn)) {
      return { ok: false, error: "Choose a valid chapter." };
    }
    const remarks = String(input.remarks ?? "").trim();
    const note = String(input.note ?? "").trim();
    if (remarks.length > 2000) return { ok: false, error: "The remarks are too long (max 2000)." };
    if (note.length > 1000) return { ok: false, error: "The update is too long (max 1000)." };

    const db = await createClient();

    // load the current state (as this admin: RLS hides other chapters' problems)
    const { data: before } = await db
      .from("problems")
      .select(
        "id, problem_code, title, review_status, progress, is_public, chapter_id, reporter_name, reporter_email"
      )
      .eq("id", id)
      .maybeSingle();
    if (!before) {
      return { ok: false, error: "Problem not found, or you do not have permission." };
    }

    // rules: only a verified problem can have progress and can be published
    const verified = reviewIn === "verified";
    const progress = verified ? progressIn : before.progress;
    const isPublic = verified && input.isPublic === true;

    const reviewChanged = reviewIn !== before.review_status;
    const progressChanged = verified && progress !== before.progress;

    const patch: Record<string, unknown> = {
      review_status: reviewIn,
      progress,
      is_public: isPublic,
      admin_remarks: remarks || null,
    };
    if (chapterIn !== before.chapter_id) patch.chapter_id = chapterIn;
    if (reviewChanged) {
      patch.reviewed_by = me.id;
      patch.reviewed_at = new Date().toISOString();
    }

    // RLS checks again (an admin can never move a problem to a chapter they do not manage)
    const { data: saved, error } = await db
      .from("problems")
      .update(patch)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !saved) {
      if (error) console.error("update problem failed:", error.message);
      return {
        ok: false,
        error: "Could not save. You may not have permission for that chapter.",
      };
    }

    // progress history (public or internal)
    if (progressChanged || (verified && note)) {
      await db.from("problem_updates").insert({
        problem_id: id,
        author_id: me.id,
        progress,
        note: note || null,
        is_public: input.notePublic === true,
      });
    }

    // one email to the reporter, if asked
    if (input.notify === true) {
      let kind: "problem_verified" | "problem_rejected" | "problem_progress" | null = null;
      if (reviewChanged && reviewIn === "verified") kind = "problem_verified";
      else if (reviewChanged && reviewIn === "rejected") kind = "problem_rejected";
      else if (verified && (progressChanged || (note && input.notePublic === true))) {
        kind = "problem_progress";
      }

      if (kind) {
        const mail = buildProblemEmail(kind, {
          name: before.reporter_name,
          code: before.problem_code,
          title: before.title,
          progressLabel: PROBLEM_STATUS_LABEL[progress] ?? progress,
          note: input.notePublic === true && note ? note : null,
          trackUrl: `${MAIN}/track`,
        });
        after(() =>
          sendEmail({
            to: before.reporter_email,
            ...mail,
            template: kind as string,
            chapterId: (chapterIn ?? before.chapter_id) ?? undefined,
          })
        );
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "problem.update",
      table_name: "problems",
      record_id: id,
      details: {
        code: before.problem_code,
        review: reviewIn,
        progress,
        published: isPublic,
        assigned: chapterIn,
        emailed: input.notify === true,
      },
    });

    revalidatePath("/admin/problems");
    revalidatePath("/problems");
    revalidatePath(`/problems/${before.problem_code}`);

    return {
      ok: true,
      row: {
        review: reviewIn,
        progress,
        isPublic,
        chapterId: chapterIn,
        remarks,
      },
    };
  }

  // ---------- Server action: the files of one problem (private links, 10 minutes) ----------
  async function loadFiles(problemId: string): Promise<FilesResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(problemId))) return { ok: false, error: "Invalid request." };

    // as the admin: RLS only returns files of problems they may manage
    const db = await createClient();
    const { data } = await db
      .from("problem_files")
      .select("id, path, kind, original_name, size_bytes, is_public")
      .eq("problem_id", problemId)
      .order("created_at");

    const list = data ?? [];
    if (list.length === 0) return { ok: true, files: [] };

    const { data: signed } = await createAdminClient()
      .storage.from("problem-uploads")
      .createSignedUrls(
        list.map((f) => f.path),
        600
      );

    return {
      ok: true,
      files: list.map((f) => ({
        id: f.id,
        kind: f.kind as "image" | "document",
        name: f.original_name ?? "file",
        sizeKb: Math.max(1, Math.round(f.size_bytes / 1024)),
        isPublic: f.is_public,
        url: signed?.find((s) => s.path === f.path)?.signedUrl ?? "",
      })),
    };
  }

  // ---------- Server action: make one file public or private ----------
  async function setFilePublic(fileId: string, isPublic: boolean): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(fileId))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("problem_files")
      .update({ is_public: isPublic === true })
      .eq("id", fileId)
      .select("id, problem_id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("file toggle failed:", error.message);
      return { ok: false, error: "Could not save, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: isPublic === true ? "problem.file_public" : "problem.file_private",
      table_name: "problem_files",
      record_id: fileId,
    });

    revalidatePath("/problems");
    return { ok: true };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const review = REVIEWS.includes(one(sp.review)) ? one(sp.review) : "";
  const progress = PROGRESS.includes(one(sp.progress)) ? one(sp.progress) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { data: sectors } = await supabase
    .from("sectors")
    .select("slug, name")
    .order("display_order");
  const category = (sectors ?? []).some((s) => s.slug === one(sp.category))
    ? one(sp.category)
    : "";
  const sectorName = new Map((sectors ?? []).map((s) => [s.slug, s.name]));

  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("problems")
    .select(
      "id, problem_code, title, category, description, state, district, locality, landmark, chapter_id, reporter_name, reporter_email, reporter_phone, review_status, progress, is_public, admin_remarks, created_at, reviewed_at, chapters(name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (review) query = query.eq("review_status", review);
  if (progress) query = query.eq("progress", progress);
  if (category) query = query.eq("category", category);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) {
    query = query.or(
      `title.ilike.%${term}%,problem_code.ilike.%${term}%,reporter_name.ilike.%${term}%,reporter_email.ilike.%${term}%`
    );
  }

  const count = (status?: string) => {
    let c = supabase.from("problems").select("id", { count: "exact", head: true });
    if (status) c = c.eq("review_status", status);
    return c;
  };

  const [{ data, count: total }, all, pending, verified, rejected, { data: chapterList }] =
    await Promise.all([
      query,
      count(),
      count("pending"),
      count("verified"),
      count("rejected"),
      supabase
        .from("chapters")
        .select("id, name, parent_id")
        .eq("is_active", true)
        .neq("level", "national")
        .order("name"),
    ]);

  const rows: ProblemRow[] = (data ?? []).map((r) => {
    const ch = Array.isArray(r.chapters) ? r.chapters[0] : r.chapters;
    return {
      id: r.id,
      code: r.problem_code,
      title: r.title,
      category: sectorName.get(r.category) ?? r.category,
      description: r.description,
      state: r.state,
      district: r.district,
      locality: r.locality,
      landmark: r.landmark ?? "",
      chapterId: r.chapter_id,
      chapterName: ch?.name ?? "",
      reporterName: r.reporter_name,
      reporterEmail: r.reporter_email,
      reporterPhone: r.reporter_phone ?? "",
      review: r.review_status,
      progress: r.progress,
      isPublic: r.is_public,
      remarks: r.admin_remarks ?? "",
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
    };
  });

  const chapters = (chapterList ?? [])
    .filter((c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId)
    .map((c) => ({ id: c.id, name: c.name }));

  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = Boolean(q || progress || category);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = {
      q,
      review,
      progress,
      category,
      page: String(page),
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/problems?${s}` : "/admin/problems";
  };

  const exportParams = new URLSearchParams();
  if (q) exportParams.set("q", q);
  if (review) exportParams.set("review", review);
  if (progress) exportParams.set("progress", progress);
  if (category) exportParams.set("category", category);

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    { key: "pending", label: "Needs review", n: pending.count ?? 0 },
    { key: "verified", label: "Verified", n: verified.count ?? 0 },
    { key: "rejected", label: "Rejected", n: rejected.count ?? 0 },
  ];

  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Problems</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Reported problems
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Review what people report. Verify a problem, follow its progress, and
        publish it only when you are happy for everyone to see it.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Review status">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={link({ review: t.key, page: "" })}
            role="tab"
            aria-selected={t.key === review}
            className={`rounded-full border px-5 py-2 text-sm font-bold transition-colors ${
              t.key === review
                ? "border-foreground bg-foreground text-white"
                : "border-line bg-card hover:border-brand hover:text-brand"
            }`}
          >
            {t.label} <span className="opacity-70">({t.n})</span>
          </Link>
        ))}
      </div>

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_170px_220px_auto]">
        {review && <input type="hidden" name="review" value={review} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search title, ID, reporter name or email"
            className={control}
          />
        </div>
        <div>
          <label htmlFor="progress" className="sr-only">Progress</label>
          <select id="progress" name="progress" defaultValue={progress} className={control}>
            <option value="">Any progress</option>
            {PROGRESS.map((p) => (
              <option key={p} value={p}>{PROBLEM_STATUS_LABEL[p]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="category" className="sr-only">Category</label>
          <select id="category" name="category" defaultValue={category} className={control}>
            <option value="">All categories</option>
            {(sectors ?? []).map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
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
              href={link({ q: "", progress: "", category: "", page: "" })}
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
            ? "No problems"
            : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, totalCount)} of ${totalCount}`}
        </p>
        <a
          href={`/api/admin/problems-export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {filtered || review ? "No problems match these filters." : "No problems reported yet."}
            </p>
            <p className="mt-2 text-muted">
              {filtered || review
                ? "Try clearing the search or changing the filters."
                : "Reports from the Submit a Problem page appear here."}
            </p>
          </div>
        ) : (
          <ProblemsManager
            key={`${review}-${progress}-${category}-${q}-${page}`}
            rows={rows}
            chapters={chapters}
            canUnassign={top}
            update={updateProblem}
            loadFiles={loadFiles}
            setFilePublic={setFilePublic}
          />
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