import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { deleteImageByUrl, uploadImage } from "@/lib/storage";
import { INDIAN_STATES } from "@/lib/validators";
import {
  EVENT_KINDS,
  eventPhase,
  fmtDateTime,
  fromIstLocal,
  toIstLocal,
} from "@/lib/events";
import EventsManager, {
  type ActionResult,
  type EventRow,
} from "@/components/admin/EventsManager";

export const metadata: Metadata = { title: "Events" };

const PAGE_SIZE = 20;
const STATUSES = ["draft", "published", "archived"];
const KINDS = EVENT_KINDS.map((k) => k.value as string);
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_OK = (v: string) => /^\+?\d{10,13}$/.test(v.replace(/[\s-]/g, ""));

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

function revalidateEvents(slug?: string) {
  revalidatePath("/admin/events");
  revalidatePath("/events");
  revalidatePath("/");
  if (slug) revalidatePath(`/events/${slug}`);
}

export default async function EventsAdminPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const top = isTopAdmin(admin.role);
  const supabase = await createClient();

  // ---------- Server action: create or edit an event ----------
  async function saveEvent(formData: FormData): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const f = (k: string) => String(formData.get(k) ?? "").trim();

    const id = f("id");
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const title = f("title");
    const kind = f("kind");
    const chapterRaw = f("chapter_id");
    const chapterId = chapterRaw === "" ? null : chapterRaw;
    const summary = f("summary");
    const description = f("description");
    const venue = f("venue");
    const city = f("city");
    const state = f("state");
    const agenda = f("agenda");
    const eligibility = f("eligibility");
    const contactEmail = f("contact_email");
    const contactPhone = f("contact_phone");
    const status = f("status");

    if (title.length < 3 || title.length > 150)
      return { ok: false, error: "Enter the title (3 to 150 characters)." };
    if (!KINDS.includes(kind)) return { ok: false, error: "Choose the type." };
    if (chapterId !== null && !UUID.test(chapterId))
      return { ok: false, error: "Choose a valid chapter." };
    if (summary.length < 10 || summary.length > 300)
      return { ok: false, error: "The summary must be 10 to 300 characters." };
    if (description.length > 5000)
      return { ok: false, error: "The description is too long (max 5000)." };
    if (venue.length > 150) return { ok: false, error: "The venue is too long." };
    if (city.length > 80) return { ok: false, error: "The city is too long." };
    if (state && !(INDIAN_STATES as readonly string[]).includes(state))
      return { ok: false, error: "Choose a valid state." };
    if (eligibility.length > 500)
      return { ok: false, error: "Eligibility is too long (max 500)." };
    if (contactEmail && (!EMAIL.test(contactEmail) || contactEmail.length > 254))
      return { ok: false, error: "Enter a valid contact email." };
    if (contactPhone && !PHONE_OK(contactPhone))
      return { ok: false, error: "Enter a valid contact phone number." };
    if (!STATUSES.includes(status)) return { ok: false, error: "Choose a status." };

    const agendaLines = agenda.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (agendaLines.length > 15)
      return { ok: false, error: "The agenda can have at most 15 lines." };
    if (agendaLines.some((l) => l.length > 200))
      return { ok: false, error: "Each agenda line must be under 200 characters." };

    const startsAt = fromIstLocal(f("starts_at"));
    if (!startsAt) return { ok: false, error: "Enter the start date and time." };
    const endsRaw = f("ends_at");
    const endsAt = endsRaw ? fromIstLocal(endsRaw) : null;
    if (endsRaw && !endsAt) return { ok: false, error: "The end date is not valid." };
    if (endsAt && endsAt < startsAt)
      return { ok: false, error: "The end must be after the start." };
    const deadlineRaw = f("reg_deadline");
    const deadline = deadlineRaw ? fromIstLocal(deadlineRaw) : null;
    if (deadlineRaw && !deadline)
      return { ok: false, error: "The registration deadline is not valid." };

    const capRaw = f("capacity");
    let capacity: number | null = null;
    if (capRaw) {
      capacity = Number.parseInt(capRaw, 10);
      if (!Number.isFinite(capacity) || capacity < 1 || capacity > 100000)
        return { ok: false, error: "Capacity must be a number from 1 to 100000." };
    }

    const regEnabled = f("reg_enabled") === "1";
    const regOpen = regEnabled && f("reg_open") === "1";

    const photo = formData.get("poster");
    const newPoster = photo instanceof File && photo.size > 0 ? photo : null;
    const removePoster = f("remove_poster") === "1";

    const db = await createClient();

    const row: Record<string, unknown> = {
      title,
      kind,
      summary,
      description: description || null,
      chapter_id: chapterId,
      starts_at: startsAt,
      ends_at: endsAt,
      venue: venue || null,
      city: city || null,
      state: state || null,
      agenda: agendaLines.join("\n") || null,
      eligibility: eligibility || null,
      contact_email: contactEmail || null,
      contact_phone: contactPhone || null,
      registration_enabled: regEnabled,
      registration_open: regOpen,
      registration_deadline: deadline,
      capacity,
      is_featured: f("featured") === "1",
      status,
    };

    let slug = "";
    let oldPoster: string | null = null;

    if (id) {
      // the web address (slug) never changes once it exists
      const { data: existing } = await db
        .from("events")
        .select("slug, poster_url")
        .eq("id", id)
        .maybeSingle();
      if (!existing) return { ok: false, error: "Event not found, or you do not have permission." };
      slug = existing.slug;
      oldPoster = existing.poster_url;
    } else {
      slug = f("slug").toLowerCase();
      if (slug.length < 3 || slug.length > 60 || !SLUG.test(slug)) {
        return {
          ok: false,
          error: "The web address can use small letters, numbers and single dashes (3 to 60 characters).",
        };
      }
      row.slug = slug;
      row.created_by = me.id;
    }

    let uploadedUrl: string | null = null;
    if (newPoster) {
      const up = await uploadImage(newPoster, "events");
      if (!up.ok) return { ok: false, error: up.error };
      uploadedUrl = up.url;
      row.poster_url = uploadedUrl;
    } else if (removePoster && id) {
      row.poster_url = null;
    }

    // RLS checks the permission once more (an admin can only use chapters they manage)
    let savedId = id;
    let message = "Could not save. Please try again.";
    let failed = false;

    if (id) {
      const { data, error } = await db
        .from("events")
        .update(row)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      failed = !!error || !data;
      if (error) {
        console.error("update event failed:", error.message);
        if (error.code === "42501") message = "You do not have permission to use that chapter.";
      }
    } else {
      const { data, error } = await db.from("events").insert(row).select("id").single();
      failed = !!error || !data;
      if (data) savedId = data.id;
      if (error) {
        console.error("insert event failed:", error.message);
        if (error.code === "23505") message = "That web address is already used by another event.";
        else if (error.code === "42501")
          message = "You do not have permission to create events for that chapter.";
      }
    }

    if (failed) {
      await deleteImageByUrl(uploadedUrl); // do not leave an orphan file behind
      return { ok: false, error: message };
    }

    if (id && (uploadedUrl || removePoster)) await deleteImageByUrl(oldPoster);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "event.update" : "event.create",
      table_name: "events",
      record_id: savedId,
      details: { title, status, kind },
    });

    revalidateEvents(slug);
    return { ok: true };
  }

  // ---------- Server action: delete an event (only if nobody registered) ----------
  async function deleteEvent(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data: ev } = await db
      .from("events")
      .select("slug, title, poster_url")
      .eq("id", id)
      .maybeSingle();
    if (!ev) return { ok: false, error: "Event not found, or you do not have permission." };

    const { count } = await db
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id);
    if ((count ?? 0) > 0) {
      return {
        ok: false,
        error: "This event has registrations, so it cannot be deleted. Archive it instead.",
      };
    }

    const { data, error } = await db
      .from("events")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("delete event failed:", error.message);
      return { ok: false, error: "Could not delete. Please try again." };
    }

    await deleteImageByUrl(ev.poster_url);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "event.delete",
      table_name: "events",
      record_id: id,
      details: { title: ev.title },
    });

    revalidateEvents(ev.slug);
    return { ok: true };
  }

  // ---------- Server action: post an update on the event page ----------
  async function addUpdate(id: string, text: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const note = String(text ?? "").trim();
    if (note.length < 3 || note.length > 1000)
      return { ok: false, error: "The update must be 3 to 1000 characters." };

    const db = await createClient();
    const { data: ev } = await db.from("events").select("slug").eq("id", id).maybeSingle();
    if (!ev) return { ok: false, error: "Event not found, or you do not have permission." };

    const { error } = await db
      .from("event_updates")
      .insert({ event_id: id, author_id: me.id, note });
    if (error) {
      console.error("add event update failed:", error.message);
      return { ok: false, error: "Could not save. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "event.update_posted",
      table_name: "events",
      record_id: id,
    });

    revalidateEvents(ev.slug);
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
    .from("events")
    .select(
      "id, slug, title, kind, summary, description, chapter_id, starts_at, ends_at, venue, city, state, poster_url, agenda, eligibility, contact_email, contact_phone, registration_enabled, registration_open, registration_deadline, capacity, is_featured, status, chapters(name), event_registrations(count)",
      { count: "exact" }
    )
    .order("starts_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (status) query = query.eq("status", status);
  if (kind) query = query.eq("kind", kind);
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

  const events = data ?? [];
  const ids = events.map((e) => e.id);
  const { data: updates } = ids.length
    ? await supabase
        .from("event_updates")
        .select("event_id, note, created_at")
        .in("event_id", ids)
        .order("created_at", { ascending: false })
        .limit(300)
    : { data: [] };

  const updatesOf = new Map<string, { note: string; at: string }[]>();
  for (const u of updates ?? []) {
    const list = updatesOf.get(u.event_id) ?? [];
    if (list.length < 5) list.push({ note: u.note, at: fmtDateTime(u.created_at) });
    updatesOf.set(u.event_id, list);
  }

  const rows: EventRow[] = events.map((e) => {
    const ch = Array.isArray(e.chapters) ? e.chapters[0] : e.chapters;
    const regs = Array.isArray(e.event_registrations)
      ? (e.event_registrations[0]?.count ?? 0)
      : 0;
    return {
      id: e.id,
      slug: e.slug,
      title: e.title,
      kind: e.kind,
      summary: e.summary,
      description: e.description ?? "",
      chapterId: e.chapter_id,
      chapterName: ch?.name ?? "National",
      startsLocal: toIstLocal(e.starts_at),
      endsLocal: toIstLocal(e.ends_at),
      deadlineLocal: toIstLocal(e.registration_deadline),
      whenLabel: fmtDateTime(e.starts_at),
      phase: eventPhase(e.starts_at, e.ends_at, e.kind),
      venue: e.venue ?? "",
      city: e.city ?? "",
      state: e.state ?? "",
      posterUrl: e.poster_url,
      agenda: e.agenda ?? "",
      eligibility: e.eligibility ?? "",
      contactEmail: e.contact_email ?? "",
      contactPhone: e.contact_phone ?? "",
      regEnabled: e.registration_enabled,
      regOpen: e.registration_open,
      capacity: e.capacity ? String(e.capacity) : "",
      featured: e.is_featured,
      status: e.status,
      registrations: regs,
      updates: updatesOf.get(e.id) ?? [],
    };
  });

  const chapters = (chapterList ?? [])
    .filter((c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId)
    .map((c) => ({ id: c.id, name: c.name }));

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(q || status || kind);

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, status, kind, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/admin/events?${s}` : "/admin/events";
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
      <p className="eyebrow text-brand">Events</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Events and initiatives
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Create events, workshops, campaigns and initiatives. A published item
        appears on the website and moves from upcoming to past on its own, by date.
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

      <form method="get" className="mt-5 grid gap-3 md:grid-cols-[1fr_200px_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Search title or web address" className={control} />
        </div>
        <div>
          <label htmlFor="kind" className="sr-only">Type</label>
          <select id="kind" name="kind" defaultValue={kind} className={control}>
            <option value="">All types</option>
            {EVENT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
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
              href={link({ q: "", kind: "", page: "" })}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      <div className="mt-6">
        <EventsManager
          key={`${status}-${kind}-${q}-${page}`}
          rows={rows}
          chapters={chapters}
          canNational={top}
          states={[...INDIAN_STATES]}
          kinds={[...EVENT_KINDS]}
          total={total}
          filtered={filtered || Boolean(status)}
          save={saveEvent}
          remove={deleteEvent}
          addUpdate={addUpdate}
        />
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