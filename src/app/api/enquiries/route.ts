import { NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildEnquiryEmail } from "@/lib/email/contact-templates";
import { enquirySchema } from "@/lib/contact";

export const runtime = "nodejs";

const MAX_PER_DAY = 5; // per email address

const fail = (error: string, status: number, errors?: Record<string, string>) =>
  NextResponse.json({ error, ...(errors ? { errors } : {}) }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return fail("Request too large.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request.", 400);
  }

  // ---- spam checks ----
  if (body.website) {
    return NextResponse.json({ ok: true, code: "ENQ-RECEIVED" }); // a bot: pretend it worked
  }
  const startedAt = Number(body.startedAt);
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 3000) {
    return fail("That was very quick. Please check your message and send it again.", 429);
  }

  // ---- validate (same rules as the browser) ----
  const parsed = enquirySchema.safeParse(body.values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return fail("Please fix the highlighted fields.", 422, errors);
  }
  const v = parsed.data;
  const email = v.email.toLowerCase();

  const db = createAdminClient();

  // ---- limit how many messages one email can send in a day ----
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await db
    .from("enquiries")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_DAY) {
    return fail("You have sent several messages today. Please try again tomorrow.", 429);
  }

  const { data: saved, error } = await db
    .from("enquiries")
    .insert({
      kind: v.kind,
      name: v.name,
      email,
      phone: v.phone || null,
      organisation: v.organisation || null,
      subject: v.subject || null,
      message: v.message,
      consent: true,
    })
    .select("enq_code")
    .single();

  if (error || !saved) {
    console.error("enquiry insert failed:", error?.message);
    return fail("We could not send your message. Please try again.", 500);
  }

  // ---- confirmation email (sent after the response, so the form does not wait) ----
  const mail = buildEnquiryEmail({ name: v.name, code: saved.enq_code, kind: v.kind });
  after(() => sendEmail({ to: email, ...mail, template: "enquiry_received" }));

  return NextResponse.json({ ok: true, code: saved.enq_code });
}