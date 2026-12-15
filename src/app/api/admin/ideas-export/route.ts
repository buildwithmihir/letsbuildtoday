import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

const REVIEWS = ["pending", "approved", "rejected"];
const STAGES = ["under_consideration", "being_implemented", "implemented"];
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
  const stage = STAGES.includes(url.searchParams.get("stage") ?? "")
    ? (url.searchParams.get("stage") as string)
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
      .from("ideas")
      .select(
        "idea_code, title, category, state, explanation, proposed_solution, expected_impact, resources, review_status, stage, is_public, is_featured, show_name, submitter_name, submitter_email, admin_remarks, created_at, reviewed_at, chapters(name), problems(problem_code)"
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);

    if (review) query = query.eq("review_status", review);
    if (stage) query = query.eq("stage", stage);
    if (category) query = query.eq("category", category);
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,idea_code.ilike.%${term}%,submitter_name.ilike.%${term}%,submitter_email.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("ideas export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  const header = [
    "Idea ID",
    "Title",
    "Category",
    "State",
    "Related problem",
    "Assigned chapter",
    "Explanation",
    "Proposed solution",
    "Expected impact",
    "Resources",
    "Review status",
    "Stage",
    "Published",
    "Featured",
    "Name may be shown",
    "Submitter name",
    "Submitter email",
    "Admin remarks",
    "Shared (IST)",
    "Reviewed (IST)",
  ];

  const first = <T,>(v: unknown): T | undefined =>
    Array.isArray(v) ? (v[0] as T | undefined) : ((v as T | null) ?? undefined);

  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    const ch = first<{ name?: string }>(r.chapters);
    const pr = first<{ problem_code?: string }>(r.problems);
    lines.push(
      [
        r.idea_code,
        r.title,
        r.category,
        r.state,
        pr?.problem_code ?? "",
        ch?.name ?? "",
        r.explanation,
        r.proposed_solution,
        r.expected_impact,
        r.resources,
        r.review_status,
        r.stage,
        r.is_public,
        r.is_featured,
        r.show_name,
        r.submitter_name,
        r.submitter_email,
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
    action: "ideas.export",
    table_name: "ideas",
    details: { review: review || null, stage: stage || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8 (names show correctly)
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-ideas-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}