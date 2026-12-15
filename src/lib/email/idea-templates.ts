import { firstName, render, type Content } from "@/lib/email/templates";

export type IdeaEmailKind =
  | "idea_received"
  | "idea_approved"
  | "idea_rejected"
  | "idea_stage";

export type IdeaEmailCtx = {
  name: string;
  code: string;
  title: string;
  stageLabel?: string;
  note?: string | null;
  ideaUrl?: string;
};

function content(kind: IdeaEmailKind, ctx: IdeaEmailCtx): Content {
  const first = firstName(ctx.name);
  const codeLabel = "IDEA ID";
  const cta = ctx.ideaUrl ? { label: "View your idea", url: ctx.ideaUrl } : undefined;

  switch (kind) {
    case "idea_received":
      return {
        subject: `We received your idea (${ctx.code})`,
        heading: "We got your idea",
        codeLabel,
        lines: [
          `Hi ${first},`,
          `Thank you for sharing "${ctx.title}". Our team will review it. Only approved ideas are shown on the website, and your email is never shown.`,
          "Keep the Idea ID below for reference.",
        ],
      };
    case "idea_approved":
      return {
        subject: `Your idea is approved (${ctx.code})`,
        heading: "Your idea is approved",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `Good news. Your idea "${ctx.title}" has been approved. Thank you for thinking about how to solve a real problem.`,
        ],
      };
    case "idea_rejected":
      return {
        subject: `An update on your idea (${ctx.code})`,
        heading: "An update on your idea",
        codeLabel,
        lines: [
          `Hi ${first},`,
          `Thank you for sharing "${ctx.title}". After reviewing it, we are not able to take this idea forward at this time.`,
          "We truly appreciate your effort, and we hope you will keep sharing ideas.",
        ],
      };
    case "idea_stage":
      return {
        subject: `Progress update on your idea (${ctx.code})`,
        heading: "Progress update",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `There is an update on "${ctx.title}". Its status is now: ${ctx.stageLabel ?? "updated"}.`,
          ...(ctx.note ? [`A note from our team: ${ctx.note}`] : []),
        ],
      };
  }
}

export function buildIdeaEmail(kind: IdeaEmailKind, ctx: IdeaEmailCtx) {
  return render(content(kind, ctx), ctx.code, "");
}