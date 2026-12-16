import "server-only";
import { createClient } from "@/lib/supabase/server";
import { eventPhase, type EventPhase } from "@/lib/events";

export type ChapterEvent = {
  slug: string;
  title: string;
  kind: string;
  summary: string;
  startsAt: string;
  venue: string;
  city: string;
  posterUrl: string | null;
  phase: EventPhase;
};

export type ChapterUpdate = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  important: boolean;
  publishAt: string;
};

export type ChapterPerson = {
  id: string;
  name: string;
  designation: string;
  photoUrl: string | null;
};

export type ChapterContent = {
  events: ChapterEvent[];
  updates: ChapterUpdate[];
  people: ChapterPerson[];
};

function excerpt(text: string, max = 140): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

// Events, updates and team of one chapter (and the chapters directly under it,
// so a state chapter also shows what its city chapters do).
export async function getChapterContent(chapterId: string): Promise<ChapterContent> {
  const empty: ChapterContent = { events: [], updates: [], people: [] };

  try {
    const supabase = await createClient();

    const { data: kids } = await supabase
      .from("chapters")
      .select("id")
      .eq("parent_id", chapterId)
      .eq("is_active", true);
    const ids = [chapterId, ...(kids ?? []).map((k) => k.id)];

    const nowIso = new Date().toISOString();

    // explicit filters: a logged-in admin must not see drafts here
    const [ev, an, pe] = await Promise.all([
      supabase
        .from("events")
        .select("slug, title, kind, summary, starts_at, ends_at, venue, city, poster_url")
        .in("chapter_id", ids)
        .eq("status", "published")
        .order("starts_at", { ascending: false })
        .limit(30),
      supabase
        .from("announcements")
        .select("slug, title, body, category, is_important, publish_at")
        .in("chapter_id", ids)
        .eq("status", "published")
        .lte("publish_at", nowIso)
        .order("publish_at", { ascending: false })
        .limit(3),
      supabase
        .from("people")
        .select("id, name, designation, photo_url")
        .in("chapter_id", ids)
        .eq("is_active", true)
        .order("display_order")
        .order("name")
        .limit(8),
    ]);

    const now = new Date();
    const all: ChapterEvent[] = (ev.data ?? []).map((e) => ({
      slug: e.slug,
      title: e.title,
      kind: e.kind,
      summary: e.summary,
      startsAt: e.starts_at,
      venue: e.venue ?? "",
      city: e.city ?? "",
      posterUrl: e.poster_url,
      phase: eventPhase(e.starts_at, e.ends_at, e.kind, now),
    }));

    // upcoming and ongoing first (soonest first), then the latest past ones
    const live = all
      .filter((e) => e.phase !== "past")
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    const past = all
      .filter((e) => e.phase === "past")
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());

    return {
      events: [...live, ...past].slice(0, 3),
      updates: (an.data ?? []).map((a) => ({
        slug: a.slug,
        title: a.title,
        excerpt: excerpt(a.body),
        category: a.category,
        important: a.is_important,
        publishAt: a.publish_at,
      })),
      people: (pe.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        designation: p.designation,
        photoUrl: p.photo_url,
      })),
    };
  } catch (e) {
    console.error("chapter content failed:", e);
    return empty;
  }
}