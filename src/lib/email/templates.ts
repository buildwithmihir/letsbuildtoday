// Email content. No server-only code here, so it is easy to reuse later
// (for example to show a preview in the admin panel).

// ---------- types ----------
export type EmailKind = "received" | "shortlisted" | "approved" | "rejected";

export type EmailCtx = {
  name: string;
  code: string;
  formName: string;
  chapterName: string;
};

export type ProblemEmailKind =
  | "problem_received"
  | "problem_verified"
  | "problem_rejected"
  | "problem_progress";

export type ProblemEmailCtx = {
  name: string;
  code: string;
  title: string;
  progressLabel?: string;
  note?: string | null;
  trackUrl?: string;
};

export const FORM_NAME: Record<string, string> = {
  student: "Student Registration",
  volunteer: "Volunteer application",
  ambassador: "Campus Ambassador application",
};

export const STATUS_EMAIL_KINDS: string[] = [
  "shortlisted",
  "approved",
  "rejected",
];

// ---------- shared look ----------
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

export type Content = {
  subject: string;
  heading: string;
  lines: string[];
  codeLabel: string;
  cta?: { label: string; url: string };
  // a picture shown above the code box (for example the QR code of an entry pass)
  image?: { url: string; alt: string };
};

export function render(c: Content, code: string, footerName: string) {
  const paragraphs = c.lines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:${C.muted};">${esc(line)}</p>`,
    )
    .join("");

  // only ever link to normal web addresses
  const cta =
    c.cta && /^https?:\/\//i.test(c.cta.url)
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;">
           <tr><td style="background:${C.orange};border-radius:999px;">
             <a href="${esc(c.cta.url)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">${esc(c.cta.label)}</a>
           </td></tr>
         </table>`
      : "";

  const image =
    c.image && /^https?:\/\//i.test(c.image.url)
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 4px;">
           <tr><td style="background:#ffffff;border:1px solid ${C.line};border-radius:12px;padding:12px;">
             <img src="${esc(c.image.url)}" width="180" height="180" alt="${esc(c.image.alt)}" style="display:block;width:180px;height:180px;" />
           </td></tr>
         </table>`
      : "";

  const footer = footerName
    ? `This is an automated email from Let&rsquo;s Build Today (${esc(footerName)}).`
    : "This is an automated email from Let&rsquo;s Build Today.";

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:${C.cream};font-family:Arial,Helvetica,sans-serif;color:${C.teal};">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(c.heading)} (${esc(code)})</span>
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
            ${image}
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;">
              <tr>
                <td style="border:1px dashed ${C.orange};background:#fff4ec;border-radius:12px;padding:14px 20px;">
                  <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:${C.muted};">${esc(c.codeLabel)}</div>
                  <div style="margin-top:4px;font-size:22px;font-weight:800;letter-spacing:2px;color:${C.teal};">${esc(code)}</div>
                </td>
              </tr>
            </table>
            ${cta}
          </td>
        </tr>
        <tr>
          <td style="padding:20px 8px 0;font-size:12px;line-height:1.6;color:${C.muted};">
            ${footer} If this was not you, you can ignore this email.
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
    `${c.codeLabel[0]}${c.codeLabel.slice(1).toLowerCase()}: ${code}`,
    ...(c.cta ? ["", `${c.cta.label}: ${c.cta.url}`] : []),
    "",
    `${footer.replace(/&rsquo;/g, "'")} If this was not you, you can ignore this email.`,
  ].join("\n");

  return { subject: c.subject, html, text };
}

export const firstName = (name: string) =>
  name.trim().split(/\s+/)[0] || "there";

// ---------- applications (volunteer, ambassador, student) ----------
function applicationContent(kind: EmailKind, ctx: EmailCtx): Content {
  const first = firstName(ctx.name);
  const codeLabel = "REFERENCE ID";

  switch (kind) {
    case "received":
      return {
        subject: `We received your application (${ctx.code})`,
        heading: "We got your application",
        codeLabel,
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
        codeLabel,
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
        codeLabel,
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
        codeLabel,
        lines: [
          `Hi ${first},`,
          `Thank you for your interest in ${ctx.chapterName}. After reviewing your ${ctx.formName}, we are not able to take it forward at this time.`,
          "We truly appreciate the time you took to apply, and we hope you will stay connected with us.",
        ],
      };
  }
}

export function buildEmail(kind: EmailKind, ctx: EmailCtx) {
  return render(applicationContent(kind, ctx), ctx.code, ctx.chapterName);
}

// ---------- problems ----------
function problemContent(kind: ProblemEmailKind, ctx: ProblemEmailCtx): Content {
  const first = firstName(ctx.name);
  const codeLabel = "PROBLEM ID";
  const cta = ctx.trackUrl
    ? { label: "Track your problem", url: ctx.trackUrl }
    : undefined;

  switch (kind) {
    case "problem_received":
      return {
        subject: `We received your report (${ctx.code})`,
        heading: "We got your report",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `Thank you for reporting "${ctx.title}". Our team will review it. Only verified problems are shown on the website, and your contact details are never shown.`,
          "Keep the Problem ID below. You can check the status of your report at any time.",
        ],
      };
    case "problem_verified":
      return {
        subject: `Your report is verified (${ctx.code})`,
        heading: "Your report is verified",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `Good news. After review, we have verified your report "${ctx.title}".`,
          "Thank you for helping us see what is really happening on the ground. You can follow its progress using the link below.",
        ],
      };
    case "problem_rejected":
      return {
        subject: `An update on your report (${ctx.code})`,
        heading: "An update on your report",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `Thank you for reporting "${ctx.title}". After reviewing it, we are not able to take this report forward at this time.`,
          "We truly appreciate you taking the time to tell us, and we hope you will keep noticing and reporting problems around you.",
        ],
      };
    case "problem_progress":
      return {
        subject: `Progress update on your report (${ctx.code})`,
        heading: "Progress update",
        codeLabel,
        cta,
        lines: [
          `Hi ${first},`,
          `There is an update on "${ctx.title}". Its status is now: ${ctx.progressLabel ?? "updated"}.`,
          ...(ctx.note ? [`A note from our team: ${ctx.note}`] : []),
        ],
      };
  }
}

export function buildProblemEmail(
  kind: ProblemEmailKind,
  ctx: ProblemEmailCtx,
) {
  return render(problemContent(kind, ctx), ctx.code, "");
}
