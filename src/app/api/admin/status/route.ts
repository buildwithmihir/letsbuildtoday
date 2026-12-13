import { NextResponse, after } from "next/server";
import { getAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/send";
import {
  buildEmail,
  FORM_NAME,
  STATUS_EMAIL_KINDS,
  type EmailKind,
} from "@/lib/email/templates";

const STATUSES = ["pending", "shortlisted", "approved", "rejected"];
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  // 1) must be a logged-in, active admin
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  // 2) must come from our own site
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: "Not allowed." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Not allowed." }, { status: 403 });
    }
  }

  // 3) read + validate
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const id = String(body.id ?? "");
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Invalid application." }, { status: 400 });
  }

  const status = body.status === undefined ? undefined : String(body.status);
  if (status !== undefined && !STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  let remarks: string | undefined;
  if (body.remarks !== undefined) {
    remarks = String(body.remarks);
    if (remarks.length > 2000) {
      return NextResponse.json(
        { error: "Remarks are too long (max 2000 characters)." },
        { status: 400 }
      );
    }
  }

  if (status === undefined && remarks === undefined) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  // 4) load the current row (as this admin: RLS hides other chapters' rows)
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("applications")
    .select(
      "status, full_name, email, form_type, application_code, chapter_id, chapters(name)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!before) {
    return NextResponse.json(
      { error: "Application not found, or you do not have permission to change it." },
      { status: 403 }
    );
  }

  const patch: Record<string, unknown> = {};
  if (status !== undefined) {
    patch.status = status;
    patch.reviewed_by = admin.id;
    patch.reviewed_at = new Date().toISOString();
  }
  if (remarks !== undefined) patch.admin_remarks = remarks.trim() || null;

  // 5) update (RLS checks again)
  const { data, error } = await supabase
    .from("applications")
    .update(patch)
    .eq("id", id)
    .select("id, status, admin_remarks, reviewed_at")
    .maybeSingle();

  if (error) {
    console.error("status update failed:", error.message);
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Application not found, or you do not have permission to change it." },
      { status: 403 }
    );
  }

  // 6) tell the applicant, only when the status really changed to
  //    shortlisted / approved / rejected
  const emailQueued =
    status !== undefined &&
    status !== before.status &&
    STATUS_EMAIL_KINDS.includes(status);

  if (emailQueued) {
    const chapter = Array.isArray(before.chapters)
      ? before.chapters[0]
      : before.chapters;
    const mail = buildEmail(status as EmailKind, {
      name: before.full_name,
      code: before.application_code,
      formName: FORM_NAME[before.form_type] ?? "application",
      chapterName: chapter?.name ?? "Let’s Build Today",
    });
    after(() =>
      sendEmail({
        to: before.email,
        ...mail,
        template: `status_${status}`,
        applicationId: id,
        chapterId: before.chapter_id,
      })
    );
  }

  // 7) activity log (who, what, when, which record)
  await supabase.from("activity_logs").insert({
    actor_id: admin.id,
    action: status ? `application.${status}` : "application.remarks",
    table_name: "applications",
    record_id: id,
    details: {
      status: status ?? null,
      remarksChanged: remarks !== undefined,
      emailQueued,
    },
  });

  return NextResponse.json({ ok: true, application: data, emailQueued });
}