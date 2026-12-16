import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";
import { fmtDate, fmtDateTime } from "@/lib/events";
import { CATEGORY_LABEL } from "@/lib/gallery";

export type SearchHit = { href: string; title: string; meta: string };
export type SearchGroup = { key: string; label: string; hits: SearchHit[] };

const LIMIT = 8;

// remove characters that have a special meaning in a search filter
const clean = (s: string) =>
  s.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

// Searches only what is public. The filters below match the rules used by the
// pages themselves, so nothing private can show up here.
export async function searchSite(raw: string): Promise<SearchGroup[]> {
  const t = clean(raw).slice(0, 60);
  if (t.length < 2) return [];

  const db = createAdminClient();
  const nowIso = new Date().toISOString();
  const like = (cols: string[]) => cols.map((c) => `${c}.ilike.%${t}%`).join(",");

  const [problems, ideas, events, updates, gallery, sectors] = await Promise.all([
    db
      .from("problems")
      .select("problem_code, title, district, state, progress")
      .eq("is_public", true)
      .eq("review_status", "verified")
      .or(like(["title", "description"]))
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    db
      .from("ideas")
      .select("idea_code, title, stage")
      .eq("is_public", true)
      .eq("review_status", "approved")
      .or(like(["title", "proposed_solution", "explanation"]))
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    db
      .from("events")
      .select("slug, title, starts_at")
      .eq("status", "published")
      .or(like(["title", "summary"]))
      .order("starts_at", { ascending: false })
      .limit(LIMIT),
    db
      .from("announcements")
      .select("slug, title, publish_at")
      .eq("status", "published")
      .lte("publish_at", nowIso)
      .or(like(["title", "body"]))
      .order("publish_at", { ascending: false })
      .limit(LIMIT),
    db
      .from("gallery_items")
      .select("slug, title, category")
      .eq("status", "published")
      .or(like(["title", "description"]))
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    db
      .from("sectors")
      .select("slug, name, description")
      .eq("is_active", true)
      .or(like(["name", "description"]))
      .order("display_order")
      .limit(6),
  ]);

  const groups: SearchGroup[] = [
    {
      key: "sectors",
      label: "Development agenda",
      hits: (sectors.data ?? []).map((s) => ({
        href: `/agenda/${s.slug}`,
        title: s.name,
        meta: s.description ?? "",
      })),
    },
    {
      key: "problems",
      label: "Problems",
      hits: (problems.data ?? []).map((p) => ({
        href: `/problems/${p.problem_code}`,
        title: p.title,
        meta: `${p.district}, ${p.state} · ${PROBLEM_STATUS_LABEL[p.progress] ?? p.progress}`,
      })),
    },
    {
      key: "ideas",
      label: "Ideas & solutions",
      hits: (ideas.data ?? []).map((i) => ({
        href: `/ideas/${i.idea_code}`,
        title: i.title,
        meta: IDEA_STAGE_LABEL[i.stage] ?? i.stage,
      })),
    },
    {
      key: "events",
      label: "Events & initiatives",
      hits: (events.data ?? []).map((e) => ({
        href: `/events/${e.slug}`,
        title: e.title,
        meta: fmtDateTime(e.starts_at),
      })),
    },
    {
      key: "updates",
      label: "Latest updates",
      hits: (updates.data ?? []).map((u) => ({
        href: `/updates/${u.slug}`,
        title: u.title,
        meta: fmtDate(u.publish_at),
      })),
    },
    {
      key: "gallery",
      label: "Gallery & stories",
      hits: (gallery.data ?? []).map((g) => ({
        href: `/gallery/${g.slug}`,
        title: g.title,
        meta: CATEGORY_LABEL[g.category] ?? "",
      })),
    },
  ];

  return groups.filter((g) => g.hits.length > 0);
}