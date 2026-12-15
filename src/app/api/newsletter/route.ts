import { NextResponse, after } from "next/server";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildNewsletterWelcome } from "@/lib/email/contact-templates";
import { newsletterSchema } from "@/lib/contact";

export const runtime = "nodejs";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const fail = (error: string, status: number, errors?: Record<string, string>) =>
  NextResponse.json({ error, ...(errors ? { errors } : {}) }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 5_000) return fail("Request too large.", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request.", 400);
  }

  // ---- spam checks ----
  if (body.website) return NextResponse.json({ ok: true, message: "You are subscribed." });
  const startedAt = Number(body.startedAt);
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 1500) {
    return fail("That was very quick. Please try again.", 429);
  }

  const parsed = newsletterSchema.safeParse(body.values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return fail("Please check the form.", 422, errors);
  }
  const email = parsed.data.email.toLowerCase();
  const source = String(body.source ?? "website").replace(/[^a-z0-9_-]/gi, "").slice(0, 20) || "website";

  const db = createAdminClient();
  const token = randomBytes(24).toString("hex"); // 48 characters

  const { data: existing } = await db
    .from("newsletter_subscribers")
    .select("id, status, unsubscribed_at")
    .eq("email", email)
    .maybeSingle();

  let sendWelcome = false;
  let unsubscribeToken = token;

  if (existing) {
    if (existing.status === "subscribed") {
      return NextResponse.json({ ok: true, already: true, message: "You are already subscribed." });
    }
    // came back after unsubscribing
    const { error } = await db
      .from("newsletter_subscribers")
      .update({
        status: "subscribed",
        token,
        subscribed_at: new Date().toISOString(),
        unsubscribed_at: null,
      })
      .eq("id", existing.id);
    if (error) {
      console.error("resubscribe failed:", error.message);
      return fail("We could not subscribe you. Please try again.", 500);
    }
    // do not let someone trigger a stream of mails to another person
    const last = existing.unsubscribed_at ? new Date(existing.unsubscribed_at).getTime() : 0;
    sendWelcome = Date.now() - last > 10 * 60 * 1000;
  } else {
    const { error } = await db
      .from("newsletter_subscribers")
      .insert({ email, token, source });
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ ok: true, already: true, message: "You are already subscribed." });
      }
      console.error("subscribe failed:", error.message);
      return fail("We could not subscribe you. Please try again.", 500);
    }
    sendWelcome = true;
  }

  if (sendWelcome) {
    const mail = buildNewsletterWelcome({
      email,
      unsubscribeUrl: `${MAIN}/unsubscribe?token=${unsubscribeToken}`,
      siteUrl: MAIN,
    });
    after(() => sendEmail({ to: email, ...mail, template: "newsletter_welcome" }));
  }
  unsubscribeToken = "";

  return NextResponse.json({
    ok: true,
    message: "You are subscribed. Thank you! Check your email for a welcome note.",
  });
}