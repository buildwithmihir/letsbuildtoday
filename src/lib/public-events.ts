import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventPhase, type EventPhase } from "@/lib/events";

export type EventCard = {
  slug: string;
  title: string;
  kind: string;
  summary: string;
  posterUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  venue: string;
  city: string;
  chapterId: string | null;
  chapterName: string;
  phase: EventPhase;
  regOpen: boolean;
  featured: boolean;
};

const CARD_COLS =
  "slug, title, kind, summary, poster_url, starts_at, ends_at, venue, city, chapter_id, registration_enabled, registration_open, registration_deadline, is_featured, chapters(name)";

// Every published event. Published events are public by design (RLS allows it).
export async function listPublicEvents(): Promise<EventCard[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select(CARD_COLS)
    .eq("status", "published")
    .order("starts_at", { ascending: true })
    .limit(500);

  const now = new Date();
  return (data ?? []).map((e) => {
    const ch = Array.isArray(e.chapters) ? e.chapters[0] : e.chapters;
    const phase = eventPhase(e.starts_at, e.ends_at, e.kind, now);
    const beforeDeadline =
      !e.registration_deadline || now.getTime() <= new Date(e.registration_deadline).getTime();
    return {
      slug: e.slug,
      title: e.title,
      kind: e.kind,
      summary: e.summary,
      posterUrl: e.poster_url,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
      venue: e.venue ?? "",
      city: e.city ?? "",
      chapterId: e.chapter_id,
      chapterName: ch?.name ?? "National",
      phase,
      regOpen:
        e.registration_enabled && e.registration_open && beforeDeadline && phase !== "past",
      featured: e.is_featured,
    };
  });
}

export type PublicEvent = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  summary: string;
  description: string;
  posterUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  venue: string;
  city: string;
  state: string;
  agenda: string;
  eligibility: string;
  contactEmail: string;
  contactPhone: string;
  registrationEnabled: boolean;
  registrationOpen: boolean;
  deadline: string | null;
  capacity: number | null;
  chapterName: string;
  registered: number;
  updates: { note: string; at: string }[];
};

export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  const supabase = await createClient();
  const { data: e } = await supabase
    .from("events")
    .select(
      "id, slug, title, kind, summary, description, poster_url, starts_at, ends_at, venue, city, state, agenda, eligibility, contact_email, contact_phone, registration_enabled, registration_open, registration_deadline, capacity, chapters(name)"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!e) return null;

  const [{ data: updates }, regs] = await Promise.all([
    supabase
      .from("event_updates")
      .select("note, created_at")
      .eq("event_id", e.id)
      .order("created_at", { ascending: false })
      .limit(20),
    // only a number is read: the registrations themselves stay private
    createAdminClient()
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", e.id)
      .neq("status", "cancelled"),
  ]);

  const ch = Array.isArray(e.chapters) ? e.chapters[0] : e.chapters;
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    kind: e.kind,
    summary: e.summary,
    description: e.description ?? "",
    posterUrl: e.poster_url,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    venue: e.venue ?? "",
    city: e.city ?? "",
    state: e.state ?? "",
    agenda: e.agenda ?? "",
    eligibility: e.eligibility ?? "",
    contactEmail: e.contact_email ?? "",
    contactPhone: e.contact_phone ?? "",
    registrationEnabled: e.registration_enabled,
    registrationOpen: e.registration_open,
    deadline: e.registration_deadline,
    capacity: e.capacity,
    chapterName: ch?.name ?? "National",
    registered: regs.count ?? 0,
    updates: (updates ?? []).map((u) => ({ note: u.note, at: u.created_at })),
  };
}