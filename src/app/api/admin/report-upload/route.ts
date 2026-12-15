import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getAdmin, isTopAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX = 4_000_000; // the host limits a request to about 4.5 MB

const fail = (error: string, status: number) =>
  NextResponse.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  // 1) only top admins manage reports
  const admin = await getAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!isTopAdmin(admin.role)) return fail("Not allowed.", 403);

  // 2) must come from our own site
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return fail("Not allowed.", 403);
    } catch {
      return fail("Not allowed.", 403);
    }
  }

  // 3) read and check the PDF (by its first bytes, not its name)
  if (Number(request.headers.get("content-length") ?? 0) > MAX + 100_000) {
    return fail("The PDF is too large (max 4 MB).", 413);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Invalid request.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("No file was sent.", 400);
  if (file.size > MAX) return fail("The PDF is too large (max 4 MB).", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf =
    bytes.length > 5 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]) === "%PDF-";
  if (!isPdf) return fail("Only PDF files are allowed.", 422);

  const db = createAdminClient();
  const path = `${randomUUID()}.pdf`;
  const { error } = await db.storage
    .from("reports")
    .upload(path, bytes, { contentType: "application/pdf", upsert: false });
  if (error) {
    console.error("report upload failed:", error.message);
    return fail("Could not upload the PDF. Please try again.", 500);
  }

  const { data } = db.storage.from("reports").getPublicUrl(path);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}