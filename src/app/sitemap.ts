import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { getChapterBySlug } from "@/lib/chapter";
import { createAdminClient } from "@/lib/supabase/admin";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const PROTOCOL = ROOT.startsWith("localhost") ? "http" : "https";

type Freq = "daily" | "weekly" | "monthly" | "yearly";

const MAIN_PAGES: { path: string; priority: number; freq: Freq }[] = [
  { path: "", priority: 1, freq: "weekly" },
  { path: "/about", priority: 0.8, freq: "monthly" },
  { path: "/agenda", priority: 0.8, freq: "monthly" },
  { path: "/problems", priority: 0.8, freq: "daily" },
  { path: "/ideas", priority: 0.8, freq: "weekly" },
  { path: "/events", priority: 0.8, freq: "weekly" },
  { path: "/gallery", priority: 0.7, freq: "weekly" },
  { path: "/impact", priority: 0.7, freq: "monthly" },
  { path: "/updates", priority: 0.7, freq: "weekly" },
  { path: "/chapters", priority: 0.8, freq: "weekly" },
  { path: "/partners", priority: 0.6, freq: "monthly" },
  { path: "/contact", priority: 0.6, freq: "yearly" },
  { path: "/get-involved", priority: 0.8, freq: "weekly" },
  { path: "/submit-problem", priority: 0.7, freq: "yearly" },
  { path: "/submit-idea", priority: 0.7, freq: "yearly" },
  { path: "/legal/privacy", priority: 0.3, freq: "yearly" },
  { path: "/legal/terms", priority: 0.3, freq: "yearly" },
];

const LIMIT = 1000;

// Public detail pages (only what is really public: the filters below match
// the rules used by the pages themselves).
async function detailPages(): Promise<MetadataRoute.Sitemap> {
  const base = `${PROTOCOL}://${ROOT}`;
  const out: MetadataRoute.Sitemap = [];

  try {
    const db = createAdminClient();
    const nowIso = new Date().toISOString();

    const [sectors, problems, ideas, events, gallery, updates] = await Promise.all([
      db.from("sectors").select("slug, updated_at").eq("is_active", true).limit(LIMIT),
      db
        .from("problems")
        .select("problem_code, updated_at")
        .eq("is_public", true)
        .eq("review_status", "verified")
        .limit(LIMIT),
      db
        .from("ideas")
        .select("idea_code, updated_at")
        .eq("is_public", true)
        .eq("review_status", "approved")
        .limit(LIMIT),
      db.from("events").select("slug, updated_at").eq("status", "published").limit(LIMIT),
      db.from("gallery_items").select("slug, updated_at").eq("status", "published").limit(LIMIT),
      db
        .from("announcements")
        .select("slug, updated_at")
        .eq("status", "published")
        .lte("publish_at", nowIso)
        .limit(LIMIT),
    ]);

    const add = (
      path: string,
      updated: string | null,
      priority: number,
      freq: Freq
    ) =>
      out.push({
        url: `${base}${path}`,
        lastModified: updated ? new Date(updated) : new Date(),
        changeFrequency: freq,
        priority,
      });

    for (const s of sectors.data ?? []) add(`/agenda/${s.slug}`, s.updated_at, 0.6, "weekly");
    for (const p of problems.data ?? []) add(`/problems/${p.problem_code}`, p.updated_at, 0.6, "weekly");
    for (const i of ideas.data ?? []) add(`/ideas/${i.idea_code}`, i.updated_at, 0.6, "weekly");
    for (const e of events.data ?? []) add(`/events/${e.slug}`, e.updated_at, 0.6, "weekly");
    for (const g of gallery.data ?? []) add(`/gallery/${g.slug}`, g.updated_at, 0.5, "monthly");
    for (const u of updates.data ?? []) add(`/updates/${u.slug}`, u.updated_at, 0.5, "monthly");
  } catch (e) {
    // the sitemap must never fail: fall back to the fixed pages
    console.error("sitemap detail pages failed:", e);
  }

  return out;
}

// Host-aware: bihar.domain.in/sitemap.xml lists the Bihar chapter,
// the main domain lists the main site.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = ((await headers()).get("host") ?? ROOT).toLowerCase();
  const now = new Date();

  if (host.endsWith(`.${ROOT}`)) {
    const sub = host.slice(0, -(ROOT.length + 1));
    if (sub && sub !== "www" && !sub.includes(".")) {
      const chapter = await getChapterBySlug(sub);
      if (chapter) {
        return [
          {
            url: `${PROTOCOL}://${host}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 1,
          },
        ];
      }
    }
  }

  const fixed: MetadataRoute.Sitemap = MAIN_PAGES.map((p) => ({
    url: `${PROTOCOL}://${ROOT}${p.path}`,
    lastModified: now,
    changeFrequency: p.freq,
    priority: p.priority,
  }));

  return [...fixed, ...(await detailPages())];
}