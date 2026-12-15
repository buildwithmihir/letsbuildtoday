import { firstName, render, type Content } from "@/lib/email/templates";

export function buildEnquiryEmail(ctx: { name: string; code: string; kind: string }) {
  const first = firstName(ctx.name);
  const partnership = ctx.kind === "partnership";
  const content: Content = {
    subject: `We received your message (${ctx.code})`,
    heading: "We got your message",
    codeLabel: "REFERENCE ID",
    lines: [
      `Hi ${first},`,
      partnership
        ? "Thank you for your interest in partnering with Let’s Build Today. Our team will read your enquiry and get back to you."
        : "Thank you for writing to Let’s Build Today. Our team will read your message and get back to you.",
      "Please keep the reference ID below if you write to us again about this.",
    ],
  };
  return render(content, ctx.code, "");
}

export function buildNewsletterWelcome(ctx: {
  email: string;
  unsubscribeUrl: string;
  siteUrl: string;
}) {
  const content: Content = {
    subject: "You are subscribed to Let’s Build Today",
    heading: "You are subscribed",
    codeLabel: "SUBSCRIBED WITH",
    cta: { label: "Visit the website", url: ctx.siteUrl },
    lines: [
      "Hi,",
      "Thank you for subscribing. We will send you news about our events, ideas and progress.",
      "If you did not sign up, or you want to stop at any time, open this link to unsubscribe:",
      ctx.unsubscribeUrl,
    ],
  };
  return render(content, ctx.email, "");
}