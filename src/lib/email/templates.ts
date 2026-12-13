// Email content. No server-only code here, so it is easy to reuse later
// (for example to show a preview in the admin panel).

export type EmailKind = "received" | "shortlisted" | "approved" | "rejected";

export type EmailCtx = {
  name: string;
  code: string;
  formName: string;
  chapterName: string;
};

export const FORM_NAME: Record<string, string> = {
  student: "Student Registration",
  volunteer: "Volunteer application",
  ambassador: "Campus Ambassador application",
};

export const STATUS_EMAIL_KINDS: string[] = ["shortlisted", "approved", "rejected"];

const C = {
  teal: "#0f383a",
  orange: "#e2590f",
  cream: "#faf6f1",
  muted: "#4f6061",
  line: "#e2dbd1",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Content = { subject: string; heading: string; lines: string[] };

function content(kind: EmailKind, ctx: EmailCtx): Content {
  const first = ctx.name.trim().split(/\s+/)[0] || "there";

  switch (kind) {
    case "received":
      return {
        subject: `We received your application (${ctx.code})`,
        heading: "We got your application",
        lines: [
          `Hi ${first},`,
          `Thank you for applying to ${ctx.chapterName}. We have received your ${ctx.formName} and our team will review it.`,
          "Please keep the reference ID below. You will get another email as soon as the status of your application changes.",
        ],
      };
    case "shortlisted":
      return {
        subject: `You are shortlisted (${ctx.code})`,
        heading: "You have been shortlisted",
        lines: [
          `Hi ${first},`,
          `Good news. Your ${ctx.formName} for ${ctx.chapterName} has been shortlisted.`,
          "Our team will contact you with the next steps.",
        ],
      };
    case "approved":
      return {
        subject: `Your application is approved (${ctx.code})`,
        heading: "Your application is approved",
        lines: [
          `Hi ${first},`,
          `Congratulations! Your ${ctx.formName} for ${ctx.chapterName} has been approved. Welcome aboard.`,
          "Our team will contact you with the next steps.",
        ],
      };
    case "rejected":
      return {
        subject: `An update on your application (${ctx.code})`,
        heading: "An update on your application",
        lines: [
          `Hi ${first},`,
          `Thank you for your interest in ${ctx.chapterName}. After reviewing your ${ctx.formName}, we are not able to take it forward at this time.`,
          "We truly appreciate the time you took to apply, and we hope you will stay connected with us.",
        ],
      };
  }
}

export function buildEmail(kind: EmailKind, ctx: EmailCtx) {
  const c = content(kind, ctx);

  const paragraphs = c.lines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:${C.muted};">${esc(line)}</p>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:${C.cream};font-family:Arial,Helvetica,sans-serif;color:${C.teal};">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.heading)} (${esc(ctx.code)})</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr>
          <td style="padding:0 4px 20px;font-size:20px;font-weight:800;letter-spacing:-0.5px;color:${C.teal};">
            LET&rsquo;S <span style="color:${C.orange};">BUILD</span> TODAY
          </td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid ${C.line};border-radius:20px;padding:32px;">
            <h1 style="margin:0 0 18px;font-size:26px;line-height:1.2;color:${C.teal};">${esc(c.heading)}</h1>
            ${paragraphs}
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;">
              <tr>
                <td style="border:1px dashed ${C.orange};background:#fff4ec;border-radius:12px;padding:14px 20px;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:${C.muted};">REFERENCE ID</div>
                  <div style="margin-top:4px;font-size:22px;font-weight:800;letter-spacing:2px;color:${C.teal};">${esc(ctx.code)}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 8px 0;font-size:12px;line-height:1.6;color:${C.muted};">
            This is an automated email from Let&rsquo;s Build Today (${esc(ctx.chapterName)}).
            If you did not apply, you can ignore this email.
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    ...c.lines,
    "",
    `Reference ID: ${ctx.code}`,
    "",
    `This is an automated email from Let's Build Today (${ctx.chapterName}). If you did not apply, you can ignore this email.`,
  ].join("\n");

  return { subject: c.subject, html, text };
}