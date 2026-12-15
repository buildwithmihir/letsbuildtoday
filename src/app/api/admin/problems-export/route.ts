import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

const REVIEWS = ["pending", "verified", "rejected"];
const PROGRESS = ["reported", "assigned", "in_progress", "resolved", "closed"];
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
  const review = REVIEWS.includes(url.searchParams.get("review") ?? "")
    ? (url.searchParams.get("review") as string)
    : "";
  const progress = PROGRESS.includes(url.searchParams.get("progress") ?? "")
    ? (url.searchParams.get("progress") as string)
    : "";
  const category = (url.searchParams.get("category") ?? "")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 60);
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
      .from("problems")
      .select(
        "problem_code, title, category, description, state, district, locality, landmark, review_status, progress, is_public, reporter_name, reporter_email, reporter_phone, admin_remarks, created_at, reviewed_at, chapters(name)"
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);

    if (review) query = query.eq("review_status", review);
    if (progress) query = query.eq("progress", progress);
    if (category) query = query.eq("category", category);
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,problem_code.ilike.%${term}%,reporter_name.ilike.%${term}%,reporter_email.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("problems export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  const header = [
    "Problem ID",
    "Title",
    "Category",
    "Description",
    "State",
    "District",
    "Locality",
    "Landmark",
    "Assigned chapter",
    "Review status",
    "Progress",
    "Published",
    "Reporter name",
    "Reporter email",
    "Reporter phone",
    "Admin remarks",
    "Reported (IST)",
    "Reviewed (IST)",
  ];

  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    const ch = Array.isArray(r.chapters)
      ? (r.chapters[0] as { name?: string } | undefined)
      : (r.chapters as { name?: string } | null);
    lines.push(
      [
        r.problem_code,
        r.title,
        r.category,
        r.description,
        r.state,
        r.district,
        r.locality,
        r.landmark,
        ch?.name ?? "",
        r.review_status,
        r.progress,
        r.is_public,
        r.reporter_name,
        r.reporter_email,
        r.reporter_phone,
        r.admin_remarks,
        ist(r.created_at as string),
        ist((r.reviewed_at as string | null) ?? null),
      ]
        .map(cell)
        .join(",")
    );
  }

  // who exported what, and when
  await supabase.from("activity_logs").insert({
    actor_id: admin.id,
    action: "problems.export",
    table_name: "problems",
    details: { review: review || null, progress: progress || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8 (names show correctly)
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-problems-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}