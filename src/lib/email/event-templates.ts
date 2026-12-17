import { firstName, render, type Content } from "@/lib/email/templates";

export type EventEmailCtx = {
  name: string;
  code: string;
  title: string;
  when: string;
  where: string;
  eventUrl: string;
  passUrl: string; // the page with the entry pass
  qrUrl: string; // the picture of the QR code
};

export function buildEventEmail(ctx: EventEmailCtx) {
  const first = firstName(ctx.name);
  const content: Content = {
    subject: `Your entry pass: ${ctx.title}`,
    heading: "You are registered",
    codeLabel: "REGISTRATION ID",
    image: { url: ctx.qrUrl, alt: "QR code of your entry pass" },
    cta: { label: "Open your entry pass", url: ctx.passUrl },
    lines: [
      `Hi ${first},`,
      `Thank you for registering for "${ctx.title}".`,
      `When: ${ctx.when}`,
      ...(ctx.where ? [`Where: ${ctx.where}`] : []),
      "Show the QR code below at the entrance. If the picture does not load, open your entry pass with the button, or tell the volunteer your registration ID.",
      `About the event: ${ctx.eventUrl}`,
    ],
  };
  return render(content, ctx.code, "");
}
