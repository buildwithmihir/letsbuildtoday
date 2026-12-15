import { NextResponse, after } from "next/server";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildIdeaEmail } from "@/lib/email/idea-templates";
import { IDEA_LIMITS, ideaSchema } from "@/lib/ideas";

export const runtime = "nodejs";

const BUCKET = "problem-uploads"; // private bucket, idea files live under ideas/
const MAX_IDEAS_PER_DAY = 3; // per email address

const isPdf = (b: Uint8Array) =>
  b.length > 5 && String.fromCharCode(b[0], b[1], b[2], b[3], b[4]) === "%PDF-";

const fail = (error: string, status: number, errors?: Record<string, string>) =>
  NextResponse.json({ error, ...(errors ? { errors } : {}) }, { status });

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > IDEA_LIMITS.totalBytes + 200_000) {
    return fail("The files are too large. Please use smaller PDFs.", 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Invalid request.", 400);
  }

  // ---- spam checks ----
  if (String(form.get("website") ?? "")) {
    return NextResponse.json({ ok: true, code: "IDEA-RECEIVED" }); // a bot: pretend it worked
  }
  const startedAt = Number(form.get("startedAt"));
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 5000) {
    return fail("That was very quick. Please check your answers and submit again.", 429);
  }

  // ---- validate the text fields (same rules as the browser) ----
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("data") ?? ""));
  } catch {
    return fail("Invalid request.", 400);
  }
  const parsed = ideaSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return fail("Please fix the highlighted fields.", 422, errors);
  }
  const v = parsed.data;

  // ---- validate the files (PDF only) ----
  const docs = form.getAll("documents").filter((f): f is File => f instanceof File && f.size > 0);
  if (docs.length > IDEA_LIMITS.maxDocs) {
    return fail(`You can add up to ${IDEA_LIMITS.maxDocs} documents.`, 422, {
      documents: `You can add up to ${IDEA_LIMITS.maxDocs} documents.`,
    });
  }
  if (docs.reduce((s, f) => s + f.size, 0) > IDEA_LIMITS.totalBytes) {
    return fail("The files are too large. Please use smaller PDFs.", 413);
  }
  const prepared: { name: string; bytes: Uint8Array }[] = [];
  for (const file of docs) {
    if (file.size > IDEA_LIMITS.docBytes) {
      return fail("A PDF is too large (max 1 MB).", 413, { documents: "A PDF is too large (max 1 MB)." });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPdf(bytes)) {
      return fail("Documents must be PDF files.", 422, { documents: "Only PDF files are allowed." });
    }
    prepared.push({ name: file.name.slice(0, 120), bytes });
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

  // ---- limit how many ideas one email can send in a day ----
  const email = v.submitter_email.toLowerCase();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db
    .from("ideas")
    .select("id", { count: "exact", head: true })
    .eq("submitter_email", email)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_IDEAS_PER_DAY) {
    return fail("You have already shared several ideas today. Please try again tomorrow.", 429);
  }

  // ---- the problem this idea responds to (optional) ----
  let problemId: string | null = null;
  let chapterId: string | null = null;
  const problemCode = v.problem_code.toUpperCase();
  if (problemCode) {
    const { data: problem } = await db
      .from("problems")
      .select("id, chapter_id")
      .eq("problem_code", problemCode)
      .maybeSingle();
    if (!problem) {
      return fail("We could not find that Problem ID.", 422, {
        problem_code: "We could not find that Problem ID. Check it, or leave the field empty.",
      });
    }
    problemId = problem.id;
    chapterId = problem.chapter_id;
  }

  // ---- otherwise hand it to the chapter of that state (if there is one) ----
  if (!chapterId && v.state) {
    const { data: stateChapter } = await db
      .from("chapters")
      .select("id")
      .eq("level", "state")
      .eq("state", v.state)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    chapterId = stateChapter?.id ?? null;
  }

  // ---- upload the files first (private bucket) ----
  const id = randomUUID();
  const stored: { path: string; name: string; size: number }[] = [];
  const cleanup = async () => {
    if (stored.length > 0) await db.storage.from(BUCKET).remove(stored.map((s) => s.path));
  };
  for (const f of prepared) {
    const path = `ideas/${id}/${randomUUID()}.pdf`;
    const { error } = await db.storage
      .from(BUCKET)
      .upload(path, f.bytes, { contentType: "application/pdf", upsert: false });
    if (error) {
      console.error("idea upload failed:", error.message);
      await cleanup();
      return fail("Could not upload a file. Please try again.", 500);
    }
    stored.push({ path, name: f.name, size: f.bytes.length });
  }

  // ---- save the idea ----
  const { data: saved, error } = await db
    .from("ideas")
    .insert({
      id,
      title: v.title,
      category: v.category,
      problem_id: problemId,
      state: v.state || null,
      chapter_id: chapterId,
      explanation: v.explanation,
      proposed_solution: v.proposed_solution,
      expected_impact: v.expected_impact,
      resources: v.resources || null,
      submitter_name: v.submitter_name,
      submitter_email: email,
      show_name: v.show_name,
      consent: true,
    })
    .select("idea_code")
    .single();

  if (error || !saved) {
    console.error("idea insert failed:", error?.message);
    await cleanup();
    return fail("We could not save your idea. Please try again.", 500);
  }

  if (stored.length > 0) {
    const { error: filesError } = await db.from("idea_files").insert(
      stored.map((s) => ({
        idea_id: id,
        path: s.path,
        original_name: s.name,
        size_bytes: s.size,
      }))
    );
    if (filesError) console.error("idea files insert failed:", filesError.message);
  }

  // ---- confirmation email (sent after the response, so the form does not wait) ----
  const mail = buildIdeaEmail("idea_received", {
    name: v.submitter_name,
    code: saved.idea_code,
    title: v.title,
  });
  after(() =>
    sendEmail({
      to: email,
      ...mail,
      template: "idea_received",
      chapterId: chapterId ?? undefined,
    })
  );

  return NextResponse.json({ ok: true, code: saved.idea_code });
}