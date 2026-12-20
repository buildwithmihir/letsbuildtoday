import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_CHAPTER_SLUGS, chapterMode } from "@/lib/chapter-links";

export const FORM_TYPES = ["volunteer", "ambassador", "student"] as const;
export type FormType = (typeof FORM_TYPES)[number];

// "student" ka internal naam wahi hai (database me), screen pe "Delegate" dikhta hai
export const FORM_LABELS: Record<FormType, string> = {
  volunteer: "Become a Volunteer",
  ambassador: "Become a Campus Ambassador",
  student: "Become a Delegate",
};

export function isFormType(value: string): value is FormType {
  return (FORM_TYPES as readonly string[]).includes(value);
}

export type Chapter = {
  id: string;
  slug: string;
  name: string;
  level: "national" | "state" | "district" | "city";
  state: string | null;
  city: string | null;
  description: string | null;
  tagline: string | null;
  image_url: string | null;
};

const CHAPTER_COLUMNS =
  "id, slug, name, level, state, city, description, tagline, image_url";

const LEVEL_ORDER: Record<Chapter["level"], number> = {
  national: 0,
  state: 1,
  district: 2,
  city: 3,
};

// Cached per request: layout and page can both call it without 2 DB hits.
export const getChapterBySlug = cache(
  async (slug: string): Promise<Chapter | null> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("chapters")
      .select(CHAPTER_COLUMNS)
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    return (data as Chapter | null) ?? null;
  },
);

// All active chapters: national first, then state, district, city.
export const getActiveChapters = cache(async (): Promise<Chapter[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("chapters")
    .select(CHAPTER_COLUMNS)
    .eq("is_active", true);

  const list = (data as Chapter[] | null) ?? [];
  return list.sort(
    (a, b) =>
      LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] ||
      a.name.localeCompare(b.name),
  );
});

// Only the chapters the public may see (right now: Bihar only).
export const getPublicChapters = cache(async (): Promise<Chapter[]> => {
  const all = await getActiveChapters();
  return all.filter(
    (c) => c.level !== "national" && PUBLIC_CHAPTER_SLUGS.includes(c.slug),
  );
});

// The main site address (used for "Main site" links on chapter sites).
export function mainSiteUrl(): string {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
  const protocol = root.startsWith("localhost") ? "http" : "https";
  return `${protocol}://${root}`;
}

// Where "Explore Chapter" should go.
// National chapter = the main site.
// Path mode (default)  = /c/bihar
// Subdomain mode       = https://bihar.yourdomain.in
export function chapterUrl(chapter: Pick<Chapter, "slug" | "level">): string {
  if (chapter.level === "national") return "/";
  if (chapterMode === "path") return `/c/${chapter.slug}`;
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
  const protocol = root.startsWith("localhost") ? "http" : "https";
  return `${protocol}://${chapter.slug}.${root}`;
}

export async function getFormStatus(chapterId: string, formType: FormType) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("forms_config")
    .select("is_open, closed_message")
    .eq("chapter_id", chapterId)
    .eq("form_type", formType)
    .maybeSingle();

  // No config row = treat as closed (safe default)
  return {
    isOpen: data?.is_open ?? false,
    closedMessage:
      data?.closed_message ?? "Registrations are currently closed.",
  };
}
