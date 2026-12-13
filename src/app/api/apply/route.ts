import { NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { buildEmail, FORM_NAME } from "@/lib/email/templates";
import {
  FORM_KEYS,
  buildSchema,
  needsGuardian,
  type FormKey,
} from "@/lib/validators";

const CORE_KEYS = new Set([
  "full_name",
  "email",
  "phone",
  "consent",
  "referral_code",
]);

export async function POST(request: Request) {
  // ---- read the body safely ----
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 30_000) {
      return NextResponse.json({ error: "Request too large." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // ---- spam checks ----
  if (body.website) {
    // hidden field was filled = a bot. Pretend it worked.
    return NextResponse.json({ ok: true, code: "LBT-RECEIVED" });
  }
  const startedAt = Number(body.startedAt);
  if (Number.isFinite(startedAt) && Date.now() - startedAt < 3000) {
    return NextResponse.json(
      { error: "That was very quick. Please check your answers and submit again." },
      { status: 429 }
    );
  }

  // ---- which form / chapter ----
  const form = String(body.form ?? "");
  if (!(FORM_KEYS as readonly string[]).includes(form)) {
    return NextResponse.json({ error: "Unknown form." }, { status: 400 });
  }
  const formKey = form as FormKey;
  const slug = String(body.chapter ?? "");

  // ---- validate (same rules as the browser) ----
  const parsed = buildSchema(formKey).safeParse(body.values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return NextResponse.json(
      { error: "Please fix the highlighted fields.", errors },
      { status: 422 }
    );
  }
  const values = parsed.data as Record<string, unknown>;

  // ---- chapter + is the form open? ----
  const db = createAdminClient();

  const { data: chapter } = await db
    .from("chapters")
    .select("id, name")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found." }, { status: 404 });
  }

  const { data: config } = await db
    .from("forms_config")
    .select("is_open, closed_message")
    .eq("chapter_id", chapter.id)
    .eq("form_type", formKey)
    .maybeSingle();
  if (!config?.is_open) {
    return NextResponse.json(
      { error: config?.closed_message ?? "Registrations are currently closed." },
      { status: 403 }
    );
  }

  // ---- optional "CA referred by" code ----
  const referral = String(values.referral_code ?? "").trim().toUpperCase();
  if (referral) {
    const { data: ref } = await db
      .from("referral_codes")
      .select("code")
      .eq("code", referral)
      .eq("chapter_id", chapter.id)
      .eq("is_active", true)
      .maybeSingle();
    if (!ref) {
      return NextResponse.json(
        {
          error: "Please check the referral code.",
          errors: {
            referral_code:
              "This referral code is not valid. Check it, or leave the field empty.",
          },
        },
        { status: 422 }
      );
    }
  }

  // ---- everything that is not a core column goes into the data column ----
  const data: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(values)) {
    if (CORE_KEYS.has(key)) continue;
    if (key.startsWith("guardian_")) continue;
    data[key] = val;
  }
  if (data.age !== undefined) data.age = Number(data.age);

  if (needsGuardian(formKey, values.age)) {
    data.guardian = {
      name: values.guardian_name,
      phone: values.guardian_phone,
      email: values.guardian_email || null,
      consent: values.guardian_consent === true,
    };
  }

  // ---- save ----
  const email = String(values.email).toLowerCase();
  const fullName = String(values.full_name);

  const { data: saved, error } = await db
    .from("applications")
    .insert({
      chapter_id: chapter.id,
      form_type: formKey,
      full_name: fullName,
      email,
      phone: String(values.phone),
      data,
      consent: true,
      referral_code: referral || null,
    })
    .select("id, application_code")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        {
          error: "This email is already registered for this form.",
          errors: { email: "This email is already registered for this form." },
        },
        { status: 409 }
      );
    }
    console.error("apply insert failed:", error.message);
    return NextResponse.json(
      { error: "We could not save your application. Please try again." },
      { status: 500 }
    );
  }

  // ---- confirmation email (sent after the response, so the form does not wait) ----
  const mail = buildEmail("received", {
    name: fullName,
    code: saved.application_code,
    formName: FORM_NAME[formKey],
    chapterName: chapter.name,
  });
  after(() =>
    sendEmail({
      to: email,
      ...mail,
      template: "application_received",
      applicationId: saved.id,
      chapterId: chapter.id,
    })
  );

  return NextResponse.json({ ok: true, code: saved.application_code });
}