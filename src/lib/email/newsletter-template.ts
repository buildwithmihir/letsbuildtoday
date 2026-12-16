// Newsletter email. Plain text written by an admin becomes a clean branded email.
// No server-only code here, so a preview can reuse it later.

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

// text is already escaped here; only https links become clickable
function linkify(escaped: string): string {
  return escaped.replace(
    /(https:\/\/[^\s<]+)/g,
    `<a href="$1" style="color:${C.orange};font-weight:700;">$1</a>`,
  );
}

export function buildNewsletterEmail(ctx: {
  subject: string;
  body: string;
  unsubscribeUrl: string;
  siteUrl: string;
}) {
  // blank line = new paragraph, single line break stays a line break
  const paragraphs = ctx.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${C.muted};">${linkify(
          esc(p),
        ).replace(/\n/g, "<br>")}</p>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:0;background:${C.cream};font-family:Arial,Helvetica,sans-serif;color:${C.teal};">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(ctx.subject)}</span>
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
            <h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;color:${C.teal};">${esc(ctx.subject)}</h1>
            ${paragraphs}
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 4px;">
              <tr><td style="background:${C.orange};border-radius:999px;">
                <a href="${esc(ctx.siteUrl)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">Visit the website</a>
              </td></tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 8px 0;font-size:12px;line-height:1.6;color:${C.muted};">
            You are getting this because you subscribed to updates from Let&rsquo;s Build Today.
            <a href="${esc(ctx.unsubscribeUrl)}" style="color:${C.muted};">Unsubscribe</a>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    ctx.body,
    "",
    `Visit the website: ${ctx.siteUrl}`,
    "",
    `Unsubscribe: ${ctx.unsubscribeUrl}`,
  ].join("\n");

  return { subject: ctx.subject, html, text };
}
