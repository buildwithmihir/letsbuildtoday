import { NextResponse } from "next/server";
import { getAdmin, isTopAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

const BATCH = 1000; // the database returns at most 1000 rows per request
const MAX_ROWS = 50000;

// One CSV cell. Cells starting with = + - @ are prefixed with ' so Excel
// never runs them as a formula (CSV injection).
function cell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const ist = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })
    : "";

export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!isTopAdmin(admin.role)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const url = new URL(request.url);
  const statusRaw = url.searchParams.get("status") ?? "";
  const status = ["subscribed", "unsubscribed"].includes(statusRaw) ? statusRaw : "";
  const term = (url.searchParams.get("q") ?? "")
    .slice(0, 80)
    .replace(/[%,()*\\"':;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const supabase = await createClient(); // as the admin: RLS limits the rows

  type Row = Record<string, unknown>;
  const rows: Row[] = [];

  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let query = supabase
      .from("newsletter_subscribers")
      .select("email, status, source, subscribed_at, unsubscribed_at")
      .order("subscribed_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);
    if (status) query = query.eq("status", status);
    if (term) query = query.ilike("email", `%${term}%`);

    const { data, error } = await query;
    if (error) {
      console.error("subscribers export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  const lines = [["Email", "Status", "Source", "Subscribed (IST)", "Unsubscribed (IST)"].map(cell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.email, r.status, r.source, ist(r.subscribed_at as string), ist((r.unsubscribed_at as string | null) ?? null)]
        .map(cell)
        .join(",")
    );
  }

  await supabase.from("activity_logs").insert({
    actor_id: admin.id,
    action: "subscribers.export",
    table_name: "newsletter_subscribers",
    details: { status: status || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-subscribers-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}