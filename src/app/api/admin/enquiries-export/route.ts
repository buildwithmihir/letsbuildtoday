import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

const STATUSES = ["new", "in_progress", "resolved"];
const KINDS = ["general", "partnership", "other"];
const BATCH = 1000; // the database returns at most 1000 rows per request
const MAX_ROWS = 20000;

// One CSV cell. Cells starting with = + - @ are prefixed with ' so Excel
// never runs them as a formula. Plain phone numbers are left alone.
function cell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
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
  const statusRaw = url.searchParams.get("status") ?? "";
  const status = STATUSES.includes(statusRaw) ? statusRaw : "";
  const kindRaw = url.searchParams.get("kind") ?? "";
  const kind = KINDS.includes(kindRaw) ? kindRaw : "";
  const term = (url.searchParams.get("q") ?? "")
    .slice(0, 60)
    .replace(/[%,()*\\"':;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const supabase = await createClient(); // as the admin: RLS limits the rows

  type Row = Record<string, unknown>;
  const rows: Row[] = [];

  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let query = supabase
      .from("enquiries")
      .select(
        "enq_code, kind, name, email, phone, organisation, subject, message, status, admin_remarks, created_at"
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);

    if (status) query = query.eq("status", status);
    if (kind) query = query.eq("kind", kind);
    if (term) {
      query = query.or(
        `name.ilike.%${term}%,email.ilike.%${term}%,enq_code.ilike.%${term}%,subject.ilike.%${term}%,organisation.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("enquiries export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  const header = [
    "Enquiry ID",
    "Type",
    "Name",
    "Email",
    "Phone",
    "Organisation",
    "Subject",
    "Message",
    "Status",
    "Admin remarks",
    "Received (IST)",
  ];

  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.enq_code,
        r.kind,
        r.name,
        r.email,
        r.phone,
        r.organisation,
        r.subject,
        r.message,
        r.status,
        r.admin_remarks,
        ist(r.created_at as string),
      ]
        .map(cell)
        .join(",")
    );
  }

  // who exported what, and when
  await supabase.from("activity_logs").insert({
    actor_id: admin.id,
    action: "enquiries.export",
    table_name: "enquiries",
    details: { status: status || null, kind: kind || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8 (names show correctly)
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-enquiries-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}