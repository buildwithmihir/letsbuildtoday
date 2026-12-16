import type { Metadata } from "next";
import Link from "next/link";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { sendEmail } from "@/lib/email/send";
import { buildNewsletterEmail } from "@/lib/email/newsletter-template";
import NewsletterComposer, {
  type SendInput,
  type SendResult,
} from "@/components/admin/NewsletterComposer";

export const metadata: Metadata = { title: "Newsletter" };
export const dynamic = "force-dynamic";

// sending many emails takes a while
export const maxDuration = 60;

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const NOT_ALLOWED = "Only a Super Admin or National Admin can do this.";
const MAX_RECIPIENTS = 2000; // one send
const BATCH = 100; // the email service takes 100 emails per request

export default async function NewsletterPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Newsletter</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Newsletter
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can send the newsletter.
        </p>
      </div>
    );
  }

  // ---------- Server action: send a test, or send to every subscriber ----------
  async function sendNewsletter(input: SendInput): Promise<SendResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const subject = String(input?.subject ?? "").trim();
    const body = String(input?.body ?? "")
      .replace(/\r\n/g, "\n")
      .trim();
    const mode = input?.mode === "all" ? "all" : "test";

    if (subject.length < 3 || subject.length > 150)
      return { ok: false, error: "The subject must be 3 to 150 characters." };
    if (body.length < 20 || body.length > 8000)
      return { ok: false, error: "The message must be 20 to 8000 characters." };

    // ---- a test goes only to the admin ----
    if (mode === "test") {
      if (!me.email)
        return { ok: false, error: "Your account has no email address." };
      const mail = buildNewsletterEmail({
        subject,
        body,
        unsubscribeUrl: `${MAIN}/unsubscribe`,
        siteUrl: MAIN,
      });
      const res = await sendEmail({
        to: me.email,
        subject: `[TEST] ${subject}`,
        html: mail.html,
        text: mail.text,
        template: "newsletter_test",
      });
      if (res.status === "sent") return { ok: true, sent: 1, failed: 0 };
      return {
        ok: false,
        error:
          res.status === "skipped"
            ? "RESEND_API_KEY is not set, so no email can be sent."
            : `The email service refused it: ${res.error ?? "unknown reason"}`,
      };
    }

    // ---- send to every subscriber ----
    const key = process.env.RESEND_API_KEY;
    if (!key)
      return {
        ok: false,
        error: "RESEND_API_KEY is not set, so no email can be sent.",
      };
    const from =
      process.env.EMAIL_FROM || "Let's Build Today <onboarding@resend.dev>";

    const db = createAdminClient();
    const { data: subs, error: subsError } = await db
      .from("newsletter_subscribers")
      .select("email, token")
      .eq("status", "subscribed")
      .order("subscribed_at")
      .limit(MAX_RECIPIENTS + 1);
    if (subsError) {
      console.error("newsletter list failed:", subsError.message);
      return { ok: false, error: "Could not read the subscriber list." };
    }
    const list = subs ?? [];
    if (list.length === 0)
      return { ok: false, error: "There are no subscribers yet." };
    if (list.length > MAX_RECIPIENTS) {
      return {
        ok: false,
        error: `More than ${MAX_RECIPIENTS} subscribers. Export the list and use a bulk email tool.`,
      };
    }

    const resend = new Resend(key);
    const logs: {
      to_email: string;
      template: string;
      subject: string;
      status: string;
      error: string | null;
    }[] = [];
    let sent = 0;
    let failed = 0;

    for (let i = 0; i < list.length; i += BATCH) {
      const chunk = list.slice(i, i + BATCH);
      const payload = chunk.map((s) => {
        const url = `${MAIN}/unsubscribe?token=${s.token}`;
        const m = buildNewsletterEmail({
          subject,
          body,
          unsubscribeUrl: url,
          siteUrl: MAIN,
        });
        return {
          from,
          to: [s.email],
          subject,
          html: m.html,
          text: m.text,
          headers: { "List-Unsubscribe": `<${url}>` },
        };
      });

      let errorText: string | null = null;
      try {
        const { error } = await resend.batch.send(payload);
        if (error) errorText = error.message;
      } catch (e) {
        errorText = e instanceof Error ? e.message : "Unknown error";
      }

      if (errorText) failed += chunk.length;
      else sent += chunk.length;
      for (const s of chunk) {
        logs.push({
          to_email: s.email,
          template: "newsletter",
          subject,
          status: errorText ? "failed" : "sent",
          error: errorText,
        });
      }

      // the email service allows only a few requests per second
      if (i + BATCH < list.length) await new Promise((r) => setTimeout(r, 600));
    }

    for (let i = 0; i < logs.length; i += 500) {
      const { error } = await db
        .from("email_logs")
        .insert(logs.slice(i, i + 500));
      if (error) console.error("newsletter log failed:", error.message);
    }

    const ud = await createClient();
    await ud.from("activity_logs").insert({
      actor_id: me.id,
      action: "newsletter.send",
      table_name: "newsletter_subscribers",
      details: { subject, sent, failed },
    });

    if (sent === 0) {
      return {
        ok: false,
        error: "No email could be sent. See the Email log for the reason.",
      };
    }
    return { ok: true, sent, failed };
  }

  // ---------- Page data ----------
  const supabase = await createClient();
  const { count } = await supabase
    .from("newsletter_subscribers")
    .select("id", { count: "exact", head: true })
    .eq("status", "subscribed");

  const testSender =
    (process.env.EMAIL_FROM || "").includes("onboarding@resend.dev") ||
    !process.env.EMAIL_FROM;

  return (
    <div className="mx-auto max-w-3xl">
      <p className="eyebrow text-brand">Newsletter</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Write to your subscribers
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Send news to everyone who signed up in the website footer. Each email
        has its own unsubscribe link. The list is in{" "}
        <Link
          href="/admin/subscribers"
          className="font-bold text-brand underline-offset-4 hover:underline"
        >
          Subscribers
        </Link>
        , sent emails are in{" "}
        <Link
          href="/admin/emails"
          className="font-bold text-brand underline-offset-4 hover:underline"
        >
          Email log
        </Link>
        .
      </p>

      {testSender && (
        <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
          Emails still use the Resend test sender, which can only deliver to the
          email address of your own Resend account. Verify your domain in Resend
          and set EMAIL_FROM before sending to real subscribers.
        </p>
      )}

      <NewsletterComposer
        subscribers={count ?? 0}
        myEmail={admin.email}
        send={sendNewsletter}
      />
    </div>
  );
}
