import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { deleteImageByUrl } from "@/lib/storage";
import { GALLERY_CATEGORIES, parseVideo } from "@/lib/gallery";
import GalleryManager, {
  type ActionResult,
  type GalleryRow,
  type SaveInput,
} from "@/components/admin/GalleryManager";

export const metadata: Metadata = { title: "Gallery" };

const PAGE_SIZE = 20;
const STATUSES = ["draft", "published", "archived"];
const CATS = GALLERY_CATEGORIES.map((c) => c.value as string);
const MAX_IMAGES = 40;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Photos must be ones we uploaded ourselves into the gallery folder
const IMAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-media/gallery/`;
const IMAGE_PATH = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

function revalidateGallery(slug?: string) {
  revalidatePath("/admin/gallery");
  revalidatePath("/gallery");
  if (slug) revalidatePath(`/gallery/${slug}`);
}

export default async function GalleryAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const top = isTopAdmin(admin.role);
  const supabase = await createClient();

  // ---------- Server action: create or edit an entry ----------
  async function saveItem(input: SaveInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const title = String(input?.title ?? "").trim();
    const category = String(input?.category ?? "");
    const description = String(input?.description ?? "").trim();
    const body = String(input?.body ?? "").trim();
    const videoUrl = String(input?.videoUrl ?? "").trim();
    const occurredOn = String(input?.occurredOn ?? "").trim();
    const chapterId = input?.chapterId ? String(input.chapterId) : null;
    const eventId = input?.eventId ? String(input.eventId) : null;
    const status = String(input?.status ?? "");

    if (title.length < 3 || title.length > 150)
      return { ok: false, error: "Enter the title (3 to 150 characters)." };
    if (!CATS.includes(category)) return { ok: false, error: "Choose a category." };
    if (description.length > 400)
      return { ok: false, error: "The short description is too long (max 400)." };
    if (body.length > 8000) return { ok: false, error: "The text is too long (max 8000)." };
    if (videoUrl && (videoUrl.length > 300 || !parseVideo(videoUrl)))
      return { ok: false, error: "Use a full https link to a YouTube or Vimeo video." };
    if (occurredOn && (!DATE.test(occurredOn) || Number.isNaN(Date.parse(occurredOn))))
      return { ok: false, error: "The date is not valid." };
    if (chapterId !== null && !UUID.test(chapterId))
      return { ok: false, error: "Choose a valid chapter." };
    if (eventId !== null && !UUID.test(eventId))
      return { ok: false, error: "Choose a valid event." };
    if (!STATUSES.includes(status)) return { ok: false, error: "Choose a status." };

    const consent = input?.consent === true;
    if (status === "published" && !consent) {
      return {
        ok: false,
        error: "Confirm that you have permission to publish the photos and stories before publishing.",
      };
    }

    // the photos
    const images = Array.isArray(input?.images) ? input.images : [];
    if (images.length > MAX_IMAGES)
      return { ok: false, error: `You can add up to ${MAX_IMAGES} photos.` };
    const cleaned: { url: string; caption: string }[] = [];
    for (const im of images) {
      const url = String(im?.url ?? "");
      const caption = String(im?.caption ?? "").trim();
      if (
        url.length > 500 ||
        !url.startsWith(IMAGE_PREFIX) ||
        !IMAGE_PATH.test(url.slice(IMAGE_PREFIX.length))
      ) {
        return { ok: false, error: "A photo address is not valid. Please upload it again." };
      }
      if (caption.length > 200)
        return { ok: false, error: "A caption is too long (max 200 characters)." };
      cleaned.push({ url, caption });
    }

    if (status === "published" && cleaned.length === 0 && !videoUrl && !body) {
      return {
        ok: false,
        error: "Add a photo, a video link or the story text before publishing.",
      };
    }

    const db = await createClient();

    // the linked event must be one this admin can see
    if (eventId) {
      const { data: ev } = await db.from("events").select("id").eq("id", eventId).maybeSingle();
      if (!ev) return { ok: false, error: "That event was not found." };
    }

    const fields = {
      title,
      category,
      description: description || null,
      body: body || null,
      video_url: videoUrl || null,
      occurred_on: occurredOn || null,
      chapter_id: chapterId,
      event_id: eventId,
      is_featured: input?.featured === true && status === "published",
      status,
      consent_confirmed: consent,
    };

    let itemId = id;
    let slug = "";
    let oldUrls: string[] = [];

    if (id) {
      const { data: existing } = await db
        .from("gallery_items")
        .select("slug, gallery_images(url)")
        .eq("id", id)
        .maybeSingle();
      if (!existing) return { ok: false, error: "Entry not found, or you do not have permission." };
      slug = existing.slug;
      oldUrls = (existing.gallery_images ?? []).map((i: { url: string }) => i.url);

      const { data, error } = await db
        .from("gallery_items")
        .update(fields)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update gallery failed:", error.message);
        return {
          ok: false,
          error:
            error?.code === "42501"
              ? "You do not have permission to use that chapter."
              : "Could not save. Please try again.",
        };
      }
    } else {
      slug = String(input?.slug ?? "").trim().toLowerCase();
      if (slug.length < 3 || slug.length > 60 || !SLUG.test(slug)) {
        return {
          ok: false,
          error: "The web address can use small letters, numbers and single dashes (3 to 60 characters).",
        };
      }
      const { data, error } = await db
        .from("gallery_items")
        .insert({ ...fields, slug, created_by: me.id })
        .select("id")
        .single();
      if (error || !data) {
        if (error) console.error("insert gallery failed:", error.message);
        return {
          ok: false,
          error:
            error?.code === "23505"
              ? "That web address is already used by another entry."
              : error?.code === "42501"
                ? "You do not have permission to create entries for that chapter."
                : "Could not save. Please try again.",
        };
      }
      itemId = data.id;
    }

    // photos: replace the list (order = position in the list)
    if (id) await db.from("gallery_images").delete().eq("item_id", itemId);
    if (cleaned.length > 0) {
      const { error } = await db.from("gallery_images").insert(
        cleaned.map((im, i) => ({
          item_id: itemId,
          url: im.url,
          caption: im.caption || null,
          display_order: i,
        }))
      );
      if (error) {
        console.error("insert gallery images failed:", error.message);
        return {
          ok: false,
          error: "The details were saved, but the photos could not be saved. Please try again.",
        };
      }
    }

    // photos that were taken out are removed from storage too
    const keep = new Set(cleaned.map((i) => i.url));
    await Promise.all(oldUrls.filter((u) => !keep.has(u)).map((u) => deleteImageByUrl(u)));

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "gallery.update" : "gallery.create",
      table_name: "gallery_items",
      record_id: itemId,
      details: { title, status, photos: cleaned.length },
    });

    revalidateGallery(slug);
    return { ok: true };
  }

  // ---------- Server action: delete an entry (and its photos) ----------
  async function deleteItem(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data: item } = await db
      .from("gallery_items")
      .select("slug, title, gallery_images(url)")
      .eq("id", id)
      .maybeSingle();
    if (!item) return { ok: false, error: "Entry not found, or you do not have permission." };

    const { data, error } = await db
      .from("gallery_items")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("delete gallery failed:", error.message);
      return { ok: false, error: "Could not delete. Please try again." };
    }

    await Promise.all(
      (item.gallery_images ?? []).map((i: { url: string }) => deleteImageByUrl(i.url))
    );

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "gallery.delete",
      table_name: "gallery_items",
      record_id: id,
      details: { title: item.title },
    });

    revalidateGallery(item.slug);
    return { ok: true };
  }

  // ---------- Filters ----------
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const category = CATS.includes(one(sp.category)) ? one(sp.category) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("gallery_items")
    .select(
      "id, slug, title, category, description, body, video_url, occurred_on, chapter_id, event_id, is_featured, status, consent_confirmed, chapters(name), gallery_images(url, caption, display_order)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category", category);
  const term = q.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();
  if (term) query = query.or(`title.ilike.%${term}%,slug.ilike.%${term}%`);

  const [{ data, count }, { data: chapterList }, { data: eventList }] = await Promise.all([
    query,
    supabase
      .from("chapters")
      .select("id, name, parent_id")
      .eq("is_active", true)
      .neq("level", "national")
      .order("name"),
    supabase
      .from("events")
      .select("id, title")
      .order("starts_at", { ascending: false })
      .limit(200),
  ]);

  const rows: GalleryRow[] = (data ?? []).map((g) => {
    const ch = Array.isArray(g.chapters) ? g.chapters[0] : g.chapters;
    const imgs = [...(g.gallery_images ?? [])].sort(
      (a: { display_order: number }, b: { display_order: number }) =>
        a.display_order - b.display_order
    );
    return {
      id: g.id,
      slug: g.slug,
      title: g.title,
      category: g.category,
      description: g.description ?? "",
      body: g.body ?? "",
      videoUrl: g.video_url ?? "",
      occurredOn: g.occurred_on ?? "",
      chapterId: g.chapter_id,
      chapterName: ch?.name ?? "National",
      eventId: g.event_id,
      featured: g.is_featured,
      status: g.status,
      consent: g.consent_confirmed,
      images: imgs.map((i: { url: string; caption: string | null }) => ({
        url: i.url,
        caption: i.caption ?? "",
      })),
      videoThumb: g.video_url ? (parseVideo(g.video_url)?.thumb ?? null) : null,
    };
  });

  const chapters = (chapterList ?? [])
    .filter((c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId)
    .map((c) => ({ id: c.id, name: c.name }));

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(q || category || status);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, category, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/gallery?${s}` : "/admin/gallery";
  };

  const tabs = [
    { key: "", label: "All" },
    { key: "published", label: "Published" },
    { key: "draft", label: "Draft" },
    { key: "archived", label: "Archived" },
  ];

  const control =
    "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Gallery</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Gallery and stories
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Add photos, videos, stories and interviews. Only published entries are
        shown on the website, and you must confirm that you have permission to
        publish identifiable photos and personal stories.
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

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_230px_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Search title or web address" className={control} />
        </div>
        <div>
          <label htmlFor="category" className="sr-only">Category</label>
          <select id="category" name="category" defaultValue={category} className={control}>
            <option value="">All categories</option>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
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
              href={link({ q: "", category: "", status: "", page: "" })}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      <div className="mt-6">
        <GalleryManager
          key={`${status}-${category}-${q}-${page}`}
          rows={rows}
          chapters={chapters}
          events={(eventList ?? []).map((e) => ({ id: e.id, title: e.title }))}
          canNational={top}
          categories={[...GALLERY_CATEGORIES]}
          total={total}
          filtered={filtered}
          save={saveItem}
          remove={deleteItem}
        />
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