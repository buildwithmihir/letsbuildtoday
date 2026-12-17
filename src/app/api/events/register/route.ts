import { NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildEventEmail } from "@/lib/email/event-templates";
import {
  eventRegSchema,
  needsGuardian,
  registrationState,
} from "@/lib/event-reg";
import { fmtDateTime } from "@/lib/events";

export const runtime = "nodejs";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const fail = (error: string, status: number, errors?: Record<string, string>) =>
  NextResponse.json({ error, ...(errors ? { errors } : {}) }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return fail("Request too large.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request.", 400);
  }

  // ---- spam checks ----
  if (body.website) {
    return NextResponse.json({ ok: true, code: "REG-RECEIVED" }); // a bot: pretend it worked
  }
  const startedAt = Number(body.startedAt);
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 3000) {
    return fail(
      "That was very quick. Please check your answers and submit again.",
      429,
    );
  }

  // ---- validate (same rules as the browser) ----
  const parsed = eventRegSchema.safeParse(body.values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return fail("Please fix the highlighted fields.", 422, errors);
  }
  const v = parsed.data;

  // ---- the event, and is registration really open? ----
  const slug = String(body.slug ?? "");
  const db = createAdminClient();

  const { data: ev } = await db
    .from("events")
    .select(
      "id, slug, title, kind, starts_at, ends_at, venue, city, chapter_id, registration_enabled, registration_open, registration_deadline, capacity",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!ev) return fail("Event not found.", 404);

  const { count } = await db
    .from("event_registrations")
    .select("id", { count: "exact", head: true })
    .eq("event_id", ev.id)
    .neq("status", "cancelled");

  const state = registrationState(
    {
      registrationEnabled: ev.registration_enabled,
      registrationOpen: ev.registration_open,
      deadline: ev.registration_deadline,
      capacity: ev.capacity,
      startsAt: ev.starts_at,
      endsAt: ev.ends_at,
      kind: ev.kind,
    },
    count ?? 0,
  );
  if (!state.open) {
    return fail(
      state.reason || "Registration is not available for this event.",
      403,
    );
  }

  // ---- save ----
  const email = v.email.toLowerCase();
  const guardian = needsGuardian(v.age)
    ? {
        name: v.guardian_name,
        phone: v.guardian_phone,
        consent: v.guardian_consent === true,
      }
    : null;

  const { data: saved, error } = await db
    .from("event_registrations")
    .insert({
      event_id: ev.id,
      full_name: v.full_name,
      email,
      phone: v.phone,
      city: v.city || null,
      organisation: v.organisation || null,
      age: Number(v.age),
      guardian,
      notes: v.notes || null,
      consent: true,
    })
    .select("reg_code")
    .single();

  if (error || !saved) {
    if (error?.code === "23505") {
      return fail("This email is already registered for this event.", 409, {
        email: "This email is already registered for this event.",
      });
    }
    console.error("event registration failed:", error?.message);
    return fail("We could not save your registration. Please try again.", 500);
  }

  // ---- confirmation email with the QR entry pass (sent after the response) ----
  const mail = buildEventEmail({
    name: v.full_name,
    code: saved.reg_code,
    title: ev.title,
    when: fmtDateTime(ev.starts_at),
    where: [ev.venue, ev.city].filter(Boolean).join(", "),
    eventUrl: `${MAIN}/events/${ev.slug}`,
    passUrl: `${MAIN}/pass/${saved.reg_code}`,
    qrUrl: `${MAIN}/api/pass/${saved.reg_code}/qr.png`,
  });
  after(() =>
    sendEmail({
      to: email,
      ...mail,
      template: "event_registered",
      chapterId: ev.chapter_id ?? undefined,
    }),
  );

  return NextResponse.json({ ok: true, code: saved.reg_code });
}
