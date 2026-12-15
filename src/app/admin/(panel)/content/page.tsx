import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import {
  CONTENT_DEFAULTS,
  getSiteContent,
  type ContentKey,
} from "@/lib/content";
import ContentEditor, {
  type GroupConfig,
  type SaveResult,
} from "@/components/admin/ContentEditor";

export const metadata: Metadata = { title: "Site content" };

type Kind = "text" | "textarea" | "lines" | "pairs" | "email";
type Def = {
  key: ContentKey;
  label: string;
  kind: Kind;
  max: number;
  help?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LINES = 12;

const GROUPS: { title: string; description: string; fields: Def[] }[] = [
  {
    title: "Homepage: About section",
    description: "The text next to the big image on the home page.",
    fields: [
      { key: "about_eyebrow", label: "Small label", kind: "text", max: 40 },
      { key: "about_heading", label: "Heading", kind: "text", max: 120 },
      { key: "about_body", label: "First paragraph", kind: "textarea", max: 500 },
      { key: "about_body_2", label: "Second paragraph", kind: "textarea", max: 500 },
    ],
  },
  {
    title: "Vision and Mission",
    description: "Shown on the home page and on the About page.",
    fields: [
      { key: "vision", label: "Our Vision", kind: "textarea", max: 400 },
      { key: "mission", label: "Our Mission", kind: "textarea", max: 400 },
    ],
  },
  {
    title: "About page",
    description: "The sections of the About Us page.",
    fields: [
      { key: "about_page_intro", label: "Introduction", kind: "textarea", max: 600 },
      { key: "why_we_exist", label: "Why we exist", kind: "textarea", max: 800 },
      {
        key: "objectives",
        label: "Our objectives",
        kind: "lines",
        max: 1200,
        help: "One objective per line.",
      },
      {
        key: "approach_steps",
        label: "Our approach (steps)",
        kind: "pairs",
        max: 1200,
        help: "One step per line, written as: Title: description. Five steps look best.",
      },
      {
        key: "values",
        label: "Our values",
        kind: "pairs",
        max: 1200,
        help: "One value per line, written as: Title: description.",
      },
      {
        key: "what_we_do",
        label: "What we do",
        kind: "pairs",
        max: 1200,
        help: "One item per line, written as: Title: description.",
      },
      { key: "philosophy", label: "Development philosophy", kind: "textarea", max: 800 },
      {
        key: "long_term_goals",
        label: "Long-term goals",
        kind: "lines",
        max: 1200,
        help: "One goal per line.",
      },
    ],
  },
  {
    title: "Contact",
    description: "Shown in the website footer and in the Privacy Policy and Terms.",
        fields: [
      {
        key: "contact_email",
        label: "Official email address",
        kind: "email",
        max: 254,
        help: "Leave empty to show no email.",
      },
      { key: "contact_phone", label: "Phone number", kind: "text", max: 20, help: "Leave empty to show none." },
      { key: "contact_address", label: "Address", kind: "textarea", max: 300, help: "Leave empty to show none." },
      { key: "social_facebook", label: "Facebook link", kind: "text", max: 300, help: "A full https address. Leave empty to hide." },
      { key: "social_instagram", label: "Instagram link", kind: "text", max: 300, help: "A full https address. Leave empty to hide." },
      { key: "social_x", label: "X (Twitter) link", kind: "text", max: 300, help: "A full https address. Leave empty to hide." },
      { key: "social_linkedin", label: "LinkedIn link", kind: "text", max: 300, help: "A full https address. Leave empty to hide." },
      { key: "social_youtube", label: "YouTube link", kind: "text", max: 300, help: "A full https address. Leave empty to hide." },
    ],
  },
];

const RULES = new Map<string, Def>(
  GROUPS.flatMap((g) => g.fields).map((f) => [f.key, f])
);

function check(rule: Def, value: string): string | null {
  const lines = value.split("\n").map((l) => l.trim()).filter(Boolean);

  switch (rule.kind) {
    case "email":
      return value === "" || EMAIL.test(value)
        ? null
        : "Enter a valid email address.";
    case "text":
      return value.includes("\n")
        ? `"${rule.label}" must be a single line.`
        : null;
    case "lines":
    case "pairs": {
      if (lines.length > MAX_LINES) {
        return `"${rule.label}" can have at most ${MAX_LINES} lines.`;
      }
      if (lines.some((l) => l.length > 300)) {
        return `Each line in "${rule.label}" must be under 300 characters.`;
      }
      if (rule.kind === "pairs") {
        for (const line of lines) {
          const i = line.indexOf(": ");
          if (i < 1 || line.slice(i + 2).trim() === "") {
            return `Each line in "${rule.label}" must look like "Title: description".`;
          }
        }
      }
      return null;
    }
    default:
      return null;
  }
}

export default async function ContentPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Site content</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Website text
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can edit the website text.
        </p>
      </div>
    );
  }

  // ---------- Server action: save the changed fields ----------
  async function saveContent(changes: Record<string, string>): Promise<SaveResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) {
      return {
        ok: false,
        error: "Only a Super Admin or National Admin can edit the website text.",
      };
    }
    if (!changes || typeof changes !== "object") {
      return { ok: false, error: "Invalid request." };
    }

    const entries = Object.entries(changes);
    if (entries.length > 20) return { ok: false, error: "Too many changes at once." };

    const upserts: { key: string; value: string; updated_by: string }[] = [];
    const resets: string[] = [];

    for (const [key, raw] of entries) {
      const rule = RULES.get(key);
      if (!rule) return { ok: false, error: "Unknown field." };

      const value = String(raw ?? "").replace(/\r\n/g, "\n").trim();
      if (value.length > rule.max) {
        return {
          ok: false,
          error: `"${rule.label}" is too long (max ${rule.max} characters).`,
        };
      }
      const problem = check(rule, value);
      if (problem) return { ok: false, error: problem };
      if (key.startsWith("social_") && value && !/^https:\/\/[^\s"'<>]+$/.test(value)) {
        return { ok: false, error: `"${rule.label}" must be a full https address.` };
      }
      if (key === "contact_phone" && value && !/^[+\d\s()-]{7,20}$/.test(value)) {
        return { ok: false, error: "Enter a valid phone number." };
      }

      // empty, or identical to the standard text: go back to the standard text
      if (value === "" || value === CONTENT_DEFAULTS[rule.key]) resets.push(key);
      else upserts.push({ key, value, updated_by: me.id });
    }

    if (upserts.length === 0 && resets.length === 0) return { ok: true };

    // RLS only allows Super Admin and National Admin to write here
    const db = await createClient();

    if (upserts.length > 0) {
      const { error } = await db
        .from("site_content")
        .upsert(upserts, { onConflict: "key" });
      if (error) {
        console.error("save content failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }
    if (resets.length > 0) {
      const { error } = await db.from("site_content").delete().in("key", resets);
      if (error) {
        console.error("reset content failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "content.update",
      table_name: "site_content",
      details: { changed: upserts.map((u) => u.key), reset: resets },
    });

    revalidatePath("/");
    revalidatePath("/about");
    revalidatePath("/legal/privacy");
    revalidatePath("/legal/terms");
    revalidatePath("/admin/content");
    return { ok: true };
  }

  const content = await getSiteContent();

  const groups: GroupConfig[] = GROUPS.map((g) => ({
    title: g.title,
    description: g.description,
    fields: g.fields.map((f) => ({
      key: f.key,
      label: f.label,
      kind: f.kind,
      max: f.max,
      help: f.help,
      value: content[f.key],
      defaultValue: CONTENT_DEFAULTS[f.key],
    })),
  }));

  return (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow text-brand">Site content</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Website text
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Edit the text that appears on the website. Changes go live as soon as
        you save. Leave a field empty, or choose &ldquo;Use standard text&rdquo;,
        to go back to the original wording.
      </p>

      <div className="mt-10">
        <ContentEditor groups={groups} save={saveContent} />
      </div>
    </div>
  );
}