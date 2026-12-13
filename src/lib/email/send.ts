import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

export type SendArgs = {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  applicationId?: string;
  chapterId?: string;
};

export type SendResult = {
  status: "sent" | "failed" | "skipped";
  error?: string;
};

let client: Resend | null = null;

function getClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  client ??= new Resend(key);
  return client;
}

// Sends one email and records the result in email_logs.
// It never throws: a mail problem must never break a registration or an approval.
export async function sendEmail(args: SendArgs): Promise<SendResult> {
  const from = process.env.EMAIL_FROM || "Let's Build Today <onboarding@resend.dev>";
  const resend = getClient();

  let status: SendResult["status"];
  let providerId: string | null = null;
  let error: string | undefined;

  if (!resend) {
    status = "skipped";
    error = "RESEND_API_KEY is not set";
  } else {
    try {
      const { data, error: sendError } = await resend.emails.send({
        from,
        to: args.to,
        subject: args.subject,
        html: args.html,
        text: args.text,
      });
      if (sendError) {
        status = "failed";
        error = sendError.message;
      } else {
        status = "sent";
        providerId = data?.id ?? null;
      }
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message : "Unknown error";
    }
  }

  if (status !== "sent") {
    console.error(`email ${status} (${args.template}):`, error);
  }

  try {
    await createAdminClient().from("email_logs").insert({
      application_id: args.applicationId ?? null,
      chapter_id: args.chapterId ?? null,
      to_email: args.to,
      template: args.template,
      subject: args.subject,
      status,
      provider_id: providerId,
      error: error ?? null,
    });
  } catch (e) {
    console.error("email log failed:", e);
  }

  return { status, error };
}