import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getChecker } from "@/lib/scanner";
import { fmtDateTime } from "@/lib/events";
import ScanClient, {
  type CheckInResult,
  type Counts,
  type ScanEvent,
} from "@/components/admin/ScanClient";

export const metadata: Metadata = {
  title: "Scan entry passes",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REG = /REG-[A-Z0-9]{8}/;

type Db = ReturnType<typeof createAdminClient>;

async function tally(db: Db, eventId: string): Promise<Counts> {
  const [total, done] = await Promise.all([
    db
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .neq("status", "cancelled"),
    db
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "attended"),
  ]);
  return { total: total.count ?? 0, checkedIn: done.count ?? 0 };
}

export default async function ScanPage() {
  // Only an active admin or an active volunteer scanner may open this page.
  const me = await getChecker();
  if (!me) redirect("/admin/login?error=no-access");

  // ---------- Server action: the numbers of one event ----------
  async function counts(eventId: string): Promise<Counts> {
    "use server";

    const who = await getChecker();
    if (!who || !UUID.test(String(eventId))) return { total: 0, checkedIn: 0 };
    return tally(createAdminClient(), eventId);
  }

  // ---------- Server action: check one pass in ----------
  async function checkIn(
    eventId: string,
    codeIn: string,
  ): Promise<CheckInResult> {
    "use server";

    const who = await getChecker();
    if (!who)
      return { ok: false, kind: "error", message: "Please sign in again." };
    if (!UUID.test(String(eventId))) {
      return { ok: false, kind: "error", message: "Choose an event first." };
    }

    // the QR holds only the code, but a pasted link works too
    const code = String(codeIn ?? "")
      .toUpperCase()
      .match(REG)?.[0];
    if (!code) {
      return {
        ok: false,
        kind: "not_found",
        message: "This is not an entry pass of Let’s Build Today.",
      };
    }

    const db = createAdminClient();
    const { data: reg } = await db
      .from("event_registrations")
      .select(
        "id, event_id, full_name, status, checked_in_at, age, organisation",
      )
      .eq("reg_code", code)
      .maybeSingle();
    if (!reg) {
      return {
        ok: false,
        kind: "not_found",
        message: `No registration with the code ${code}.`,
      };
    }

    const detail = reg.organisation
      ? reg.organisation
      : reg.age
        ? `Age ${reg.age}`
        : undefined;

    if (reg.event_id !== eventId) {
      const { data: other } = await db
        .from("events")
        .select("title")
        .eq("id", reg.event_id)
        .maybeSingle();
      return {
        ok: false,
        kind: "wrong_event",
        name: reg.full_name,
        message: `This pass is for another event${other?.title ? `: ${other.title}` : ""}.`,
        counts: await tally(db, eventId),
      };
    }

    if (reg.status === "cancelled") {
      return {
        ok: false,
        kind: "cancelled",
        name: reg.full_name,
        message: "This registration was cancelled.",
      };
    }

    if (reg.status === "attended") {
      return {
        ok: false,
        kind: "already",
        name: reg.full_name,
        detail,
        message: reg.checked_in_at
          ? `Checked in earlier, ${fmtDateTime(reg.checked_in_at)}.`
          : "Checked in earlier.",
        counts: await tally(db, eventId),
      };
    }

    // The update only works while the status is still "registered", so two
    // volunteers scanning the same pass at once cannot both let it in.
    const { data: done, error } = await db
      .from("event_registrations")
      .update({
        status: "attended",
        checked_in_at: new Date().toISOString(),
        checked_in_by: who.id,
      })
      .eq("id", reg.id)
      .eq("status", "registered")
      .select("id")
      .maybeSingle();
    if (error) {
      console.error("check-in failed:", error.message);
      return {
        ok: false,
        kind: "error",
        message: "Could not save the check-in. Try again.",
      };
    }

    const counts = await tally(db, eventId);
    if (!done) {
      return {
        ok: false,
        kind: "already",
        name: reg.full_name,
        detail,
        message: "Checked in a moment ago.",
        counts,
      };
    }
    return {
      ok: true,
      kind: "ok",
      name: reg.full_name,
      detail,
      message: code,
      counts,
    };
  }

  // ---------- Page data: events with registration, nearest to now first ----------
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await createAdminClient()
    .from("events")
    .select("id, title, starts_at")
    .eq("status", "published")
    .eq("registration_enabled", true)
    .gte("starts_at", since)
    .limit(100);

  const now = Date.now();
  const events: ScanEvent[] = (data ?? [])
    .sort(
      (a, b) =>
        Math.abs(new Date(a.starts_at).getTime() - now) -
        Math.abs(new Date(b.starts_at).getTime() - now),
    )
    .slice(0, 25)
    .map((e) => ({ id: e.id, title: e.title, when: fmtDateTime(e.starts_at) }));

  return (
    <ScanClient
      who={me.name}
      isAdmin={me.kind === "admin"}
      events={events}
      checkIn={checkIn}
      counts={counts}
    />
  );
}
