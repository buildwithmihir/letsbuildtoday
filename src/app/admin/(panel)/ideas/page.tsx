import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/email/send";
import { buildIdeaEmail, type IdeaEmailKind } from "@/lib/email/idea-templates";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";
import IdeasManager, {
  type FilesResult,
  type IdeaRow,
  type UpdateInput,
  type UpdateResult,
} from "@/components/admin/IdeasManager";

export const metadata: Metadata = { title: "Ideas" };

const PAGE_SIZE = 20;
const REVIEWS = ["pending", "approved", "rejected"];
const STAGES = ["under_consideration", "being_implemented", "implemented"];
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export default async function IdeasAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const top = isTopAdmin(admin.role);
  const supabase = await createClient();

  // ---------- Server action: save the review of one idea ----------
  async function updateIdea(input: UpdateInput): Promise<UpdateResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const id = String(input?.id ?? "");
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };

    const reviewIn = String(input.review ?? "");
    const stageIn = String(input.stage ?? "");
    if (!REVIEWS.includes(reviewIn)) return { ok: false, error: "Choose a review status." };
    if (!STAGES.includes(stageIn)) return { ok: false, error: "Choose a stage." };

    const chapterIn = input.chapterId ? String(input.chapterId) : null;
    if (chapterIn !== null && !UUID.test(chapterIn)) {
      return { ok: false, error: "Choose a valid chapter." };
    }
    const problemCode = String(input.problemCode ?? "").trim().toUpperCase();
    if (problemCode && !/^PRB-[A-Z0-9]{8}$/.test(problemCode)) {
      return { ok: false, error: "A Problem ID looks like PRB-1A2B3C4D." };
    }
    const remarks = String(input.remarks ?? "").trim();
    const note = String(input.note ?? "").trim();
    if (remarks.length > 2000) return { ok: false, error: "The remarks are too long (max 2000)." };
    if (note.length > 1000) return { ok: false, error: "The update is too long (max 1000)." };

    const db = await createClient();

    // load the current state (as this admin: RLS hides other chapters' ideas)
    const { data: before } = await db
      .from("ideas")
      .select(
        "id, idea_code, title, review_status, stage, is_public, is_featured, chapter_id, problem_id, submitter_name, submitter_email"
      )
      .eq("id", id)
      .maybeSingle();
    if (!before) {
      return { ok: false, error: "Idea not found, or you do not have permission." };
    }

    // ---- the related problem ----
    let problemId: string | null = null;
    let problemTitle = "";
    if (problemCode) {
      const { data: current } = before.problem_id
        ? await db
            .from("problems")
            .select("problem_code, title")
            .eq("id", before.problem_id)
            .maybeSingle()
        : { data: null };

      if (current && current.problem_code === problemCode) {
        problemId = before.problem_id;
        problemTitle = current.title;
      } else {
        // RLS: an admin can only link problems they are allowed to see
        const { data: found } = await db
          .from("problems")
          .select("id, title")
          .eq("problem_code", problemCode)
          .maybeSingle();
        if (!found) {
          return {
            ok: false,
            error: "That Problem ID was not found, or you do not have permission to link it.",
          };
        }
        problemId = found.id;
        problemTitle = found.title;
      }
    }

    // ---- rules: approved -> public -> featured ----
    const approved = reviewIn === "approved";
    const stage = approved ? stageIn : before.stage;
    const isPublic = approved && input.isPublic === true;
    const isFeatured = isPublic && input.isFeatured === true;

    const reviewChanged = reviewIn !== before.review_status;
    const stageChanged = approved && stage !== before.stage;

    const patch: Record<string, unknown> = {
      review_status: reviewIn,
      stage,
      is_public: isPublic,
      is_featured: isFeatured,
      admin_remarks: remarks || null,
      problem_id: problemId,
    };
    if (chapterIn !== before.chapter_id) patch.chapter_id = chapterIn;
    if (reviewChanged) {
      patch.reviewed_by = me.id;
      patch.reviewed_at = new Date().toISOString();
    }

    // RLS checks again (an admin can never move an idea to a chapter they do not manage)
    const { data: saved, error } = await db
      .from("ideas")
      .update(patch)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !saved) {
      if (error) console.error("update idea failed:", error.message);
      return {
        ok: false,
        error: "Could not save. You may not have permission for that chapter.",
      };
    }

    // implementation history (public or internal)
    if (stageChanged || (approved && note)) {
      await db.from("idea_updates").insert({
        idea_id: id,
        author_id: me.id,
        stage,
        note: note || null,
        is_public: input.notePublic === true,
      });
    }

    // one email to the submitter, if asked
    if (input.notify === true) {
      let kind: IdeaEmailKind | null = null;
      if (reviewChanged && reviewIn === "approved") kind = "idea_approved";
      else if (reviewChanged && reviewIn === "rejected") kind = "idea_rejected";
      else if (approved && (stageChanged || (note && input.notePublic === true))) {
        kind = "idea_stage";
      }

      if (kind) {
        const mail = buildIdeaEmail(kind, {
          name: before.submitter_name,
          code: before.idea_code,
          title: before.title,
          stageLabel: IDEA_STAGE_LABEL[stage] ?? stage,
          note: input.notePublic === true && note ? note : null,
          // only link to the idea page when it is really public
          ideaUrl: isPublic ? `${MAIN}/ideas/${before.idea_code}` : undefined,
        });
        after(() =>
          sendEmail({
            to: before.submitter_email,
            ...mail,
            template: kind as string,
            chapterId: (chapterIn ?? before.chapter_id) ?? undefined,
          })
        );
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "idea.update",
      table_name: "ideas",
      record_id: id,
      details: {
        code: before.idea_code,
        review: reviewIn,
        stage,
        published: isPublic,
        featured: isFeatured,
        assigned: chapterIn,
        problem: problemCode || null,
        emailed: input.notify === true,
      },
    });

    revalidatePath("/admin/ideas");

    return {
      ok: true,
      row: {
        review: reviewIn,
        stage,
        isPublic,
        isFeatured,
        chapterId: chapterIn,
        problemCode,
        problemTitle,
        remarks,
      },
    };
  }

  // ---------- Server action: the PDFs of one idea (private links, 10 minutes) ----------
  async function loadFiles(ideaId: string): Promise<FilesResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(ideaId))) return { ok: false, error: "Invalid request." };

    // as the admin: RLS only returns files of ideas they may manage
    const db = await createClient();
    const { data } = await db
      .from("idea_files")
      .select("id, path, original_name, size_bytes")
      .eq("idea_id", ideaId)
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
        name: f.original_name ?? "document.pdf",
        sizeKb: Math.max(1, Math.round(f.size_bytes / 1024)),
        url: signed?.find((s) => s.path === f.path)?.signedUrl ?? "",
      })),
    };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const review = REVIEWS.includes(one(sp.review)) ? one(sp.review) : "";
  const stageFilter = STAGES.includes(one(sp.stage)) ? one(sp.stage) : "";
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
    .from("ideas")
    .select(
      "id, idea_code, title, category, state, explanation, proposed_solution, expected_impact, resources, chapter_id, problem_id, submitter_name, submitter_email, show_name, review_status, stage, is_public, is_featured, admin_remarks, created_at, reviewed_at, chapters(name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (review) query = query.eq("review_status", review);
  if (stageFilter) query = query.eq("stage", stageFilter);
  if (category) query = query.eq("category", category);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) {
    query = query.or(
      `title.ilike.%${term}%,idea_code.ilike.%${term}%,submitter_name.ilike.%${term}%,submitter_email.ilike.%${term}%`
    );
  }

  const count = (status?: string) => {
    let c = supabase.from("ideas").select("id", { count: "exact", head: true });
    if (status) c = c.eq("review_status", status);
    return c;
  };

  const [{ data, count: total }, all, pending, approved, rejected, { data: chapterList }] =
    await Promise.all([
      query,
      count(),
      count("pending"),
      count("approved"),
      count("rejected"),
      supabase
        .from("chapters")
        .select("id, name, parent_id")
        .eq("is_active", true)
        .neq("level", "national")
        .order("name"),
    ]);

  // the problems these ideas are linked to (RLS hides the ones this admin cannot see)
  const problemIds = [...new Set((data ?? []).map((r) => r.problem_id).filter(Boolean))] as string[];
  const { data: linked } = problemIds.length
    ? await supabase.from("problems").select("id, problem_code, title").in("id", problemIds)
    : { data: [] };
  const problemOf = new Map((linked ?? []).map((p) => [p.id, p]));

  const rows: IdeaRow[] = (data ?? []).map((r) => {
    const ch = Array.isArray(r.chapters) ? r.chapters[0] : r.chapters;
    const pr = r.problem_id ? problemOf.get(r.problem_id) : undefined;
    return {
      id: r.id,
      code: r.idea_code,
      title: r.title,
      category: sectorName.get(r.category) ?? r.category,
      state: r.state ?? "",
      explanation: r.explanation,
      solution: r.proposed_solution,
      impact: r.expected_impact,
      resources: r.resources ?? "",
      chapterId: r.chapter_id,
      chapterName: ch?.name ?? "",
      problemCode: pr?.problem_code ?? "",
      problemTitle: pr?.title ?? "",
      submitterName: r.submitter_name,
      submitterEmail: r.submitter_email,
      showName: r.show_name,
      review: r.review_status,
      stage: r.stage,
      isPublic: r.is_public,
      isFeatured: r.is_featured,
      remarks: r.admin_remarks ?? "",
      createdAt: r.created_at,
    };
  });

  const chapters = (chapterList ?? [])
    .filter((c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId)
    .map((c) => ({ id: c.id, name: c.name }));

  const totalCount = total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = Boolean(q || stageFilter || category);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = {
      q,
      review,
      stage: stageFilter,
      category,
      page: String(page),
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/ideas?${s}` : "/admin/ideas";
  };

  const exportParams = new URLSearchParams();
  if (q) exportParams.set("q", q);
  if (review) exportParams.set("review", review);
  if (stageFilter) exportParams.set("stage", stageFilter);
  if (category) exportParams.set("category", category);

  const tabs = [
    { key: "", label: "All", n: all.count ?? 0 },
    { key: "pending", label: "Needs review", n: pending.count ?? 0 },
    { key: "approved", label: "Approved", n: approved.count ?? 0 },
    { key: "rejected", label: "Rejected", n: rejected.count ?? 0 },
  ];

  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Ideas</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Ideas and solutions
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Review the ideas people share. Approve the good ones, follow them from
        &ldquo;under consideration&rdquo; to &ldquo;implemented&rdquo;, and
        feature the best on the website.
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

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_190px_220px_auto]">
        {review && <input type="hidden" name="review" value={review} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search title, ID, submitter name or email"
            className={control}
          />
        </div>
        <div>
          <label htmlFor="stage" className="sr-only">Stage</label>
          <select id="stage" name="stage" defaultValue={stageFilter} className={control}>
            <option value="">Any stage</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>{IDEA_STAGE_LABEL[s]}</option>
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
              href={link({ q: "", stage: "", category: "", page: "" })}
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
            ? "No ideas"
            : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, totalCount)} of ${totalCount}`}
        </p>
        <a
          href={`/api/admin/ideas-export?${exportParams.toString()}`}
          className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
        >
          Export CSV
        </a>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">
              {filtered || review ? "No ideas match these filters." : "No ideas shared yet."}
            </p>
            <p className="mt-2 text-muted">
              {filtered || review
                ? "Try clearing the search or changing the filters."
                : "Ideas from the Share an Idea page appear here."}
            </p>
          </div>
        ) : (
          <IdeasManager
            key={`${review}-${stageFilter}-${category}-${q}-${page}`}
            rows={rows}
            chapters={chapters}
            canUnassign={top}
            update={updateIdea}
            loadFiles={loadFiles}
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