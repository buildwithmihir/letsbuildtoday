import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { REG_STATUSES } from "@/lib/event-reg";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATCH = 1000; // the database returns at most 1000 rows per request
const MAX_ROWS = 20000;

// One CSV cell. Cells starting with = + - @ are prefixed with ' so Excel
// never runs them as a formula. Plain phone numbers are left alone.
function cell(value: unknown): string {
  let s =
    value === null || value === undefined
      ? ""
      : typeof value === "boolean"
        ? value
          ? "Yes"
          : "No"
        : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^\+?[\d\s-]+$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const ist = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })
    : "";

export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const url = new URL(request.url);
  const eventId = url.searchParams.get("event") ?? "";
  if (!UUID.test(eventId)) {
    return NextResponse.json({ error: "Invalid event." }, { status: 400 });
  }
  const statusRaw = url.searchParams.get("status") ?? "";
  const status = (REG_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : "";
  const term = (url.searchParams.get("q") ?? "")
    .slice(0, 60)
    .replace(/[%,()*\\"':;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const supabase = await createClient(); // as the admin: RLS limits the rows

  // the event must be one this admin may manage
  const { data: event } = await supabase
    .from("events")
    .select("id, slug, title")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  type Row = Record<string, unknown>;
  const rows: Row[] = [];

  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let query = supabase
      .from("event_registrations")
      .select(
        "reg_code, full_name, email, phone, age, city, organisation, guardian, notes, status, created_at"
      )
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);

    if (status) query = query.eq("status", status);
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,email.ilike.%${term}%,reg_code.ilike.%${term}%,phone.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("registrations export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  const header = [
    "Registration ID",
    "Name",
    "Email",
    "Phone",
    "Age",
    "City",
    "School / organisation",
    "Guardian name",
    "Guardian phone",
    "Guardian consent",
    "Notes",
    "Status",
    "Registered (IST)",
  ];

  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    const g = (r.guardian ?? {}) as { name?: string; phone?: string; consent?: boolean };
    lines.push(
      [
        r.reg_code,
        r.full_name,
        r.email,
        r.phone,
        r.age,
        r.city,
        r.organisation,
        g.name,
        g.phone,
        r.guardian ? g.consent === true : "",
        r.notes,
        r.status,
        ist(r.created_at as string),
      ]
        .map(cell)
        .join(",")
    );
  }

  // who exported what, and when
  await supabase.from("activity_logs").insert({
    actor_id: admin.id,
    action: "event_registrations.export",
    table_name: "event_registrations",
    record_id: eventId,
    details: { status: status || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8 (names show correctly)
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-registrations-${event.slug}-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}