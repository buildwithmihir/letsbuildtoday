import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { ANNOUNCEMENT_CATEGORIES } from "@/lib/impact";
import { fmtDateTime, fromIstLocal, toIstLocal } from "@/lib/events";
import AnnouncementsManager, {
  type ActionResult,
  type AnnouncementRow,
  type SaveInput,
} from "@/components/admin/AnnouncementsManager";

export const metadata: Metadata = { title: "Announcements" };

const PAGE_SIZE = 20;
const STATUSES = ["draft", "published", "archived"];
const CATS = ANNOUNCEMENT_CATEGORIES.map((c) => c.value as string);
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function revalidateUpdates(slug?: string) {
  revalidatePath("/admin/announcements");
  revalidatePath("/updates");
  revalidatePath("/");
  if (slug) revalidatePath(`/updates/${slug}`);
}

export default async function AnnouncementsAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const top = isTopAdmin(admin.role);
  const supabase = await createClient();

  // ---------- Server action: create or edit ----------
  async function saveAnnouncement(input: SaveInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const title = String(input?.title ?? "").trim();
    const body = String(input?.body ?? "").trim();
    const category = String(input?.category ?? "");
    const chapterId = input?.chapterId ? String(input.chapterId) : null;
    const status = String(input?.status ?? "");
    const publishRaw = String(input?.publishAt ?? "").trim();

    if (title.length < 3 || title.length > 150)
      return { ok: false, error: "Enter the title (3 to 150 characters)." };
    if (body.length < 10 || body.length > 8000)
      return { ok: false, error: "The text must be 10 to 8000 characters." };
    if (!CATS.includes(category)) return { ok: false, error: "Choose a category." };
    if (chapterId !== null && !UUID.test(chapterId))
      return { ok: false, error: "Choose a valid chapter." };
    if (!STATUSES.includes(status)) return { ok: false, error: "Choose a status." };

    const publishAt = publishRaw ? fromIstLocal(publishRaw) : new Date().toISOString();
    if (!publishAt) return { ok: false, error: "The publish time is not valid." };

    const db = await createClient();
    const fields = {
      title,
      body,
      category,
      chapter_id: chapterId,
      is_important: input?.important === true,
      publish_at: publishAt,
      status,
    };

    let slug = "";
    let savedId = id;

    if (id) {
      const { data, error } = await db
        .from("announcements")
        .update(fields)
        .eq("id", id)
        .select("slug")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update announcement failed:", error.message);
        return {
          ok: false,
          error:
            error?.code === "42501"
              ? "You do not have permission to use that chapter."
              : "Could not save. Please try again.",
        };
      }
      slug = data.slug;
    } else {
      slug = String(input?.slug ?? "").trim().toLowerCase();
      if (slug.length < 3 || slug.length > 60 || !SLUG.test(slug)) {
        return {
          ok: false,
          error: "The web address can use small letters, numbers and single dashes (3 to 60 characters).",
        };
      }
      const { data, error } = await db
        .from("announcements")
        .insert({ ...fields, slug, created_by: me.id })
        .select("id")
        .single();
      if (error || !data) {
        if (error) console.error("insert announcement failed:", error.message);
        return {
          ok: false,
          error:
            error?.code === "23505"
              ? "That web address is already used by another announcement."
              : error?.code === "42501"
                ? "You do not have permission to post for that chapter."
                : "Could not save. Please try again.",
        };
      }
      savedId = data.id;
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "announcement.update" : "announcement.create",
      table_name: "announcements",
      record_id: savedId,
      details: { title, status },
    });

    revalidateUpdates(slug);
    return { ok: true };
  }

  async function deleteAnnouncement(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("announcements")
      .delete()
      .eq("id", id)
      .select("slug, title")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("delete announcement failed:", error.message);
      return { ok: false, error: "Could not delete, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "announcement.delete",
      table_name: "announcements",
      record_id: id,
      details: { title: data.title },
    });

    revalidateUpdates(data.slug);
    return { ok: true };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("announcements")
    .select(
      "id, slug, title, body, category, chapter_id, is_important, publish_at, status, chapters(name)",
      { count: "exact" }
    )
    .order("publish_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) query = query.or(`title.ilike.%${term}%,slug.ilike.%${term}%`);

  const [{ data, count }, { data: chapterList }] = await Promise.all([
    query,
    supabase
      .from("chapters")
      .select("id, name, parent_id")
      .eq("is_active", true)
      .neq("level", "national")
      .order("name"),
  ]);

  const now = Date.now();
  const rows: AnnouncementRow[] = (data ?? []).map((a) => {
    const ch = Array.isArray(a.chapters) ? a.chapters[0] : a.chapters;
    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      body: a.body,
      category: a.category,
      chapterId: a.chapter_id,
      chapterName: ch?.name ?? "National",
      important: a.is_important,
      publishLocal: toIstLocal(a.publish_at),
      publishLabel: fmtDateTime(a.publish_at),
      scheduled: a.status === "published" && new Date(a.publish_at).getTime() > now,
      status: a.status,
    };
  });

  const chapters = (chapterList ?? [])
    .filter((c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId)
    .map((c) => ({ id: c.id, name: c.name }));

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/announcements?${s}` : "/admin/announcements";
  };

  const tabs = [
    { key: "", label: "All" },
    { key: "published", label: "Published" },
    { key: "draft", label: "Draft" },
    { key: "archived", label: "Archived" },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Updates</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Announcements
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Post news, notices and opportunities. Publish now, or set a future time
        and it appears on the website by itself.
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
            {t.label}
          </Link>
        ))}
      </div>

      <form method="get" className="mt-5 flex flex-wrap gap-3">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Search title or web address" className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15" />
        </div>
        <button type="submit" className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-dark">Search</button>
        {q && (
          <Link href={link({ q: "", page: "" })} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:border-brand hover:text-brand">
            Clear
          </Link>
        )}
      </form>

      <div className="mt-6">
        <AnnouncementsManager
          key={`${status}-${q}-${page}`}
          rows={rows}
          chapters={chapters}
          canNational={top}
          categories={[...ANNOUNCEMENT_CATEGORIES]}
          total={total}
          filtered={Boolean(q || status)}
          save={saveAnnouncement}
          remove={deleteAnnouncement}
        />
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