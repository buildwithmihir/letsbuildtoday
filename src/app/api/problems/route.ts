import { NextResponse, after } from "next/server";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildProblemEmail } from "@/lib/email/templates";
import { PROBLEM_LIMITS, problemSchema } from "@/lib/problems";

export const runtime = "nodejs";

const BUCKET = "problem-uploads";
const MAX_REPORTS_PER_DAY = 3; // per email address

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Kind = "jpg" | "png" | "webp" | "pdf";
const MIME: Record<Kind, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

// Look at the first bytes of a file, not at its name or the type the browser claims.
function sniff(b: Uint8Array): Kind | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return "png";
  if (
    b.length > 12 &&
    String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" &&
    String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP"
  )
    return "webp";
  if (
    b.length > 5 &&
    String.fromCharCode(b[0], b[1], b[2], b[3], b[4]) === "%PDF-"
  )
    return "pdf";
  return null;
}

const fail = (error: string, status: number, errors?: Record<string, string>) =>
  NextResponse.json({ error, ...(errors ? { errors } : {}) }, { status });

export async function POST(request: Request) {
  // ---- size guard before reading anything ----
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > PROBLEM_LIMITS.totalBytes + 200_000) {
    return fail("The files are too large. Please use smaller photos.", 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Invalid request.", 400);
  }

  // ---- spam checks ----
  if (String(form.get("website") ?? "")) {
    // hidden field was filled = a bot. Pretend it worked.
    return NextResponse.json({ ok: true, code: "PRB-RECEIVED" });
  }
  const startedAt = Number(form.get("startedAt"));
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 4000) {
    return fail("That was very quick. Please check your answers and submit again.", 429);
  }

  // ---- validate the text fields (same rules as the browser) ----
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("data") ?? ""));
  } catch {
    return fail("Invalid request.", 400);
  }
  const parsed = problemSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return fail("Please fix the highlighted fields.", 422, errors);
  }
  const v = parsed.data;

  // ---- validate the files ----
  const photos = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const docRaw = form.get("document");
  const doc = docRaw instanceof File && docRaw.size > 0 ? docRaw : null;

  if (photos.length > PROBLEM_LIMITS.maxPhotos) {
    return fail(`You can add up to ${PROBLEM_LIMITS.maxPhotos} photos.`, 422, {
      photos: `You can add up to ${PROBLEM_LIMITS.maxPhotos} photos.`,
    });
  }
  const all = doc ? [...photos, doc] : photos;
  const total = all.reduce((sum, f) => sum + f.size, 0);
  if (total > PROBLEM_LIMITS.totalBytes) {
    return fail("The files are too large. Please use smaller photos.", 413);
  }

  const prepared: { name: string; bytes: Uint8Array; kind: Kind; isDoc: boolean }[] = [];
  for (const file of all) {
    const isDoc = file === doc;
    const limit = isDoc ? PROBLEM_LIMITS.documentBytes : 1_000_000;
    if (file.size > limit) {
      return fail(
        isDoc ? "The PDF is too large (max 1 MB)." : "A photo is too large. Please use a smaller one.",
        413
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniff(bytes);
    const okKind = isDoc ? kind === "pdf" : kind === "jpg" || kind === "png" || kind === "webp";
    if (!kind || !okKind) {
      return fail(
        isDoc ? "The document must be a PDF file." : "Photos must be JPG, PNG or WebP.",
        422,
        { [isDoc ? "document" : "photos"]: isDoc ? "Only PDF files are allowed." : "Only JPG, PNG or WebP photos are allowed." }
      );
    }
    prepared.push({ name: file.name.slice(0, 120), bytes, kind, isDoc });
  }

  const db = createAdminClient();

  // ---- the category must be a real sector ----
  const { data: sector } = await db
    .from("sectors")
    .select("slug")
    .eq("slug", v.category)
    .eq("is_active", true)
    .maybeSingle();
  if (!sector) {
    return fail("Please choose a category.", 422, { category: "Please choose a category." });
  }

  // ---- limit how many reports one email can send in a day ----
  const email = v.reporter_email.toLowerCase();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db
    .from("problems")
    .select("id", { count: "exact", head: true })
    .eq("reporter_email", email)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_REPORTS_PER_DAY) {
    return fail(
      "You have already sent several reports today. Please try again tomorrow.",
      429
    );
  }

  // ---- hand it to the chapter of that state (if there is one) ----
  const { data: stateChapter } = await db
    .from("chapters")
    .select("id")
    .eq("level", "state")
    .eq("state", v.state)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  // ---- upload the files first (private bucket) ----
  const id = randomUUID();
  const stored: { path: string; kind: "image" | "document"; name: string; size: number }[] = [];

  const cleanup = async () => {
    if (stored.length > 0) {
      await db.storage.from(BUCKET).remove(stored.map((s) => s.path));
    }
  };

  for (const f of prepared) {
    const path = `${id}/${randomUUID()}.${f.kind}`;
    const { error } = await db.storage.from(BUCKET).upload(path, f.bytes, {
      contentType: MIME[f.kind],
      upsert: false,
    });
    if (error) {
      console.error("problem upload failed:", error.message);
      await cleanup();
      return fail("Could not upload a file. Please try again.", 500);
    }
    stored.push({
      path,
      kind: f.isDoc ? "document" : "image",
      name: f.name,
      size: f.bytes.length,
    });
  }

  // ---- save the problem ----
  const { data: saved, error } = await db
    .from("problems")
    .insert({
      id,
      title: v.title,
      category: v.category,
      description: v.description,
      state: v.state,
      district: v.district,
      locality: v.locality,
      landmark: v.landmark || null,
      chapter_id: stateChapter?.id ?? null,
      reporter_name: v.reporter_name,
      reporter_email: email,
      reporter_phone: v.reporter_phone || null,
      consent: true,
    })
    .select("problem_code")
    .single();

  if (error || !saved) {
    console.error("problem insert failed:", error?.message);
    await cleanup();
    return fail("We could not save your report. Please try again.", 500);
  }

  if (stored.length > 0) {
    const { error: filesError } = await db.from("problem_files").insert(
      stored.map((s) => ({
        problem_id: id,
        path: s.path,
        kind: s.kind,
        original_name: s.name,
        size_bytes: s.size,
      }))
    );
    if (filesError) {
      // the report itself is saved; the admin simply will not see the attachments
      console.error("problem files insert failed:", filesError.message);
    }
  }

  // ---- confirmation email (sent after the response, so the form does not wait) ----
  const mail = buildProblemEmail("problem_received", {
    name: v.reporter_name,
    code: saved.problem_code,
    title: v.title,
    trackUrl: `${MAIN}/track`,
  });
  after(() =>
    sendEmail({
      to: email,
      ...mail,
      template: "problem_received",
      chapterId: stateChapter?.id ?? undefined,
    })
  );

  return NextResponse.json({ ok: true, code: saved.problem_code });
}