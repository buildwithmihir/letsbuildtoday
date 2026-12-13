import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { FORM_FIELDS, FORM_KEYS, type FormKey } from "@/lib/validators";

const STATUSES = ["pending", "shortlisted", "approved", "rejected"];
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATCH = 1000; // the database returns at most 1000 rows per request
const MAX_ROWS = 20000;

// One CSV cell. Cells starting with = + - @ are prefixed with ' so Excel
// never runs them as a formula (CSV injection). Plain phone numbers are left alone.
function cell(value: unknown): string {
  let s = Array.isArray(value)
    ? value.join("; ")
    : value === null || value === undefined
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
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour12: false,
      })
    : "";

export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const url = new URL(request.url);
  const form = url.searchParams.get("form") ?? "";
  if (!(FORM_KEYS as readonly string[]).includes(form)) {
    return NextResponse.json({ error: "Unknown form." }, { status: 400 });
  }
  const formKey = form as FormKey;

  const statusRaw = url.searchParams.get("status") ?? "";
  const status = STATUSES.includes(statusRaw) ? statusRaw : "";
  const chapterRaw = url.searchParams.get("chapter") ?? "";
  const chapter = UUID.test(chapterRaw) ? chapterRaw : "";
  const term = (url.searchParams.get("q") ?? "")
    .slice(0, 60)
    .replace(/[%,()*\\"':;]/g, " ")
    .trim();

  const supabase = await createClient(); // as the admin: RLS limits the rows

  // same filters as the list page, fetched in batches
  type Row = Record<string, unknown> & { data?: Record<string, unknown> };
  const rows: Row[] = [];
  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let query = supabase
      .from("applications")
      .select(
        "application_code, status, full_name, email, phone, referral_code, data, admin_remarks, created_at, reviewed_at, chapters(name)"
      )
      .eq("form_type", formKey)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH - 1);

    if (status) query = query.eq("status", status);
    if (chapter) query = query.eq("chapter_id", chapter);
    if (term) {
      query = query.or(
        `full_name.ilike.%${term}%,email.ilike.%${term}%,application_code.ilike.%${term}%,phone.ilike.%${term}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      console.error("export failed:", error.message);
      return NextResponse.json({ error: "Export failed. Please try again." }, { status: 500 });
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < BATCH) break;
  }

  // columns
  const skip = new Set(["full_name", "email", "phone", "referral_code"]);
  const answerFields = FORM_FIELDS[formKey].filter((f) => !skip.has(f.name));
  const hasGuardian = formKey !== "ambassador";

  const header = [
    "Reference",
    "Chapter",
    "Status",
    "Name",
    "Email",
    "Phone",
    "Referral code",
    ...answerFields.map((f) => f.label.replace(" (optional)", "")),
    ...(hasGuardian
      ? ["Guardian name", "Guardian phone", "Guardian email", "Guardian consent"]
      : []),
    "Admin remarks",
    "Submitted (IST)",
    "Reviewed (IST)",
  ];

  const lines = [header.map(cell).join(",")];
  for (const r of rows) {
    const d = (r.data ?? {}) as Record<string, unknown>;
    const g = (typeof d.guardian === "object" && d.guardian
      ? d.guardian
      : {}) as Record<string, unknown>;
    const ch = Array.isArray(r.chapters)
      ? (r.chapters[0] as { name?: string } | undefined)
      : (r.chapters as { name?: string } | null);

    lines.push(
      [
        r.application_code,
        ch?.name ?? "",
        r.status,
        r.full_name,
        r.email,
        r.phone,
        r.referral_code,
        ...answerFields.map((f) => d[f.name]),
        ...(hasGuardian ? [g.name, g.phone, g.email, g.consent] : []),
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
    action: "applications.export",
    table_name: "applications",
    details: { form: formKey, status: status || null, rows: rows.length },
  });

  const day = new Date().toISOString().slice(0, 10);
  // BOM at the start so Excel reads the file as UTF-8 (names show correctly)
  return new NextResponse("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lbt-${formKey}-applications-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}