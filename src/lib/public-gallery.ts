import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL, GALLERY_CATEGORIES, parseVideo } from "@/lib/gallery";

export const GALLERY_PAGE_SIZE = 12;

export type GalleryCard = {
  slug: string;
  title: string;
  category: string;
  categoryName: string;
  description: string;
  coverUrl: string | null;
  imageCount: number;
  hasVideo: boolean;
  occurredOn: string | null;
  chapterName: string;
  featured: boolean;
};

const clean = (s: string) => s.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

type Row = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string | null;
  video_url: string | null;
  occurred_on: string | null;
  is_featured: boolean;
  chapters: { name: string } | { name: string }[] | null;
  gallery_images: { id: string }[] | null;
};

// first photo of each entry, one query for the whole page
async function coversFor(ids: string[]): Promise<Map<string, string>> {
  const covers = new Map<string, string>();
  if (ids.length === 0) return covers;
  const supabase = await createClient();
  const { data } = await supabase
    .from("gallery_images")
    .select("item_id, url")
    .in("item_id", ids)
    .order("display_order")
    .order("created_at");
  for (const r of data ?? []) if (!covers.has(r.item_id)) covers.set(r.item_id, r.url);
  return covers;
}

function toCard(r: Row, covers: Map<string, string>): GalleryCard {
  const ch = Array.isArray(r.chapters) ? r.chapters[0] : r.chapters;
  const video = r.video_url ? parseVideo(r.video_url) : null;
  return {
    slug: r.slug,
    title: r.title,
    category: r.category,
    categoryName: CATEGORY_LABEL[r.category] ?? "",
    description: r.description ?? "",
    coverUrl: covers.get(r.id) ?? video?.thumb ?? null,
    imageCount: r.gallery_images?.length ?? 0,
    hasVideo: Boolean(video),
    occurredOn: r.occurred_on,
    chapterName: ch?.name ?? "National",
    featured: r.is_featured,
  };
}

export async function listGallery(f: {
  type: string;
  q: string;
  page: number;
}): Promise<{ items: GalleryCard[]; total: number }> {
  const supabase = await createClient();
  const from = (f.page - 1) * GALLERY_PAGE_SIZE;

  // "Photographs" only keeps entries that have at least one photo (inner join)
  const images = f.type === "photographs" ? "gallery_images!inner(id)" : "gallery_images(id)";
  let query = supabase
    .from("gallery_items")
    .select(
      `id, slug, title, category, description, video_url, occurred_on, is_featured, chapters(name), ${images}`,
      { count: "exact" }
    )
    .eq("status", "published");

  if (f.type === "videos") query = query.not("video_url", "is", null);
  else if (GALLERY_CATEGORIES.some((c) => c.value === f.type)) {
    query = query.eq("category", f.type);
  }
  const term = clean(f.q).slice(0, 60);
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);

  const { data, count } = await query
    .order("is_featured", { ascending: false })
    .order("occurred_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + GALLERY_PAGE_SIZE - 1);

  const rows = (data ?? []) as unknown as Row[];
  const covers = await coversFor(rows.map((r) => r.id));
  return { total: count ?? 0, items: rows.map((r) => toCard(r, covers)) };
}

export type GalleryItem = {
  slug: string;
  title: string;
  category: string;
  categoryName: string;
  description: string;
  body: string;
  videoUrl: string;
  occurredOn: string | null;
  chapterName: string;
  images: { url: string; caption: string }[];
  event: { slug: string; title: string } | null;
};

export async function getGalleryItem(slug: string): Promise<GalleryItem | null> {
  const supabase = await createClient();
  const { data: g } = await supabase
    .from("gallery_items")
    .select(
      "id, slug, title, category, description, body, video_url, occurred_on, event_id, chapters(name)"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!g) return null;

  const [{ data: images }, eventRes] = await Promise.all([
    supabase
      .from("gallery_images")
      .select("url, caption, display_order")
      .eq("item_id", g.id)
      .order("display_order")
      .order("created_at"),
    g.event_id
      ? supabase
          .from("events")
          .select("slug, title")
          .eq("id", g.event_id)
          .eq("status", "published")
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const ch = Array.isArray(g.chapters) ? g.chapters[0] : g.chapters;
  const ev = eventRes.data as { slug: string; title: string } | null;
  return {
    slug: g.slug,
    title: g.title,
    category: g.category,
    categoryName: CATEGORY_LABEL[g.category] ?? "",
    description: g.description ?? "",
    body: g.body ?? "",
    videoUrl: g.video_url ?? "",
    occurredOn: g.occurred_on,
    chapterName: ch?.name ?? "National",
    images: (images ?? []).map((i) => ({ url: i.url, caption: i.caption ?? "" })),
    event: ev ? { slug: ev.slug, title: ev.title } : null,
  };
}

// Published entries linked to one event (shown on the event page).
export async function getGalleryForEvent(
  eventId: string
): Promise<{ slug: string; title: string; coverUrl: string | null }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("gallery_items")
    .select("id, slug, title, video_url")
    .eq("event_id", eventId)
    .eq("status", "published")
    .order("occurred_on", { ascending: false, nullsFirst: false })
    .limit(12);

  const rows = data ?? [];
  const covers = await coversFor(rows.map((r) => r.id));
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    coverUrl: covers.get(r.id) ?? (r.video_url ? (parseVideo(r.video_url)?.thumb ?? null) : null),
  }));
}