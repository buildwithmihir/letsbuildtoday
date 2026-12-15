import { firstName, render, type Content } from "@/lib/email/templates";

export type EventEmailCtx = {
  name: string;
  code: string;
  title: string;
  when: string;
  where: string;
  eventUrl: string;
};

export function buildEventEmail(ctx: EventEmailCtx) {
  const first = firstName(ctx.name);
  const content: Content = {
    subject: `You are registered: ${ctx.title}`,
    heading: "You are registered",
    codeLabel: "REGISTRATION ID",
    cta: { label: "View the event", url: ctx.eventUrl },
    lines: [
      `Hi ${first},`,
      `Thank you for registering for "${ctx.title}".`,
      `When: ${ctx.when}`,
      ...(ctx.where ? [`Where: ${ctx.where}`] : []),
      "Please keep the registration ID below. We may ask for it at the entrance.",
    ],
  };
  return render(content, ctx.code, "");
}