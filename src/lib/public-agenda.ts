import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type SectorCard = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  problems: number;
  ideas: number;
};

// All active sectors with the number of PUBLISHED problems and ideas in each.
export async function listSectors(): Promise<SectorCard[]> {
  const db = createAdminClient();

  const [{ data: sectors }, { data: problems }, { data: ideas }] = await Promise.all([
    db
      .from("sectors")
      .select("slug, name, description, icon")
      .eq("is_active", true)
      .order("display_order"),
    db
      .from("problems")
      .select("category")
      .eq("is_public", true)
      .eq("review_status", "verified")
      .limit(10000),
    db
      .from("ideas")
      .select("category")
      .eq("is_public", true)
      .eq("review_status", "approved")
      .limit(10000),
  ]);

  const tally = (rows: { category: string }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.category, (m.get(r.category) ?? 0) + 1);
    return m;
  };
  const p = tally(problems);
  const i = tally(ideas);

  return (sectors ?? []).map((s) => ({
    slug: s.slug,
    name: s.name,
    description: s.description ?? "",
    icon: s.icon,
    problems: p.get(s.slug) ?? 0,
    ideas: i.get(s.slug) ?? 0,
  }));
}

export type SectorDetail = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  intro: string;
  whyItMatters: string;
  challenges: string;
  priorities: string;
  resources: string;
  problems: {
    items: {
      code: string;
      title: string;
      state: string;
      district: string;
      progress: string;
      createdAt: string;
    }[];
    total: number;
  };
  ideas: {
    items: { code: string; title: string; stage: string }[];
    total: number;
  };
};

export async function getSector(slug: string): Promise<SectorDetail | null> {
  const db = createAdminClient();

  const { data: s } = await db
    .from("sectors")
    .select("slug, name, description, icon, intro, why_it_matters, challenges, priorities, resources")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!s) return null;

  const [problems, ideas] = await Promise.all([
    db
      .from("problems")
      .select("problem_code, title, state, district, progress, created_at", { count: "exact" })
      .eq("category", slug)
      .eq("is_public", true)
      .eq("review_status", "verified")
      .order("created_at", { ascending: false })
      .limit(6),
    db
      .from("ideas")
      .select("idea_code, title, stage", { count: "exact" })
      .eq("category", slug)
      .eq("is_public", true)
      .eq("review_status", "approved")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  return {
    slug: s.slug,
    name: s.name,
    description: s.description ?? "",
    icon: s.icon,
    intro: s.intro ?? "",
    whyItMatters: s.why_it_matters ?? "",
    challenges: s.challenges ?? "",
    priorities: s.priorities ?? "",
    resources: s.resources ?? "",
    problems: {
      total: problems.count ?? 0,
      items: (problems.data ?? []).map((p) => ({
        code: p.problem_code,
        title: p.title,
        state: p.state,
        district: p.district,
        progress: p.progress,
        createdAt: p.created_at,
      })),
    },
    ideas: {
      total: ideas.count ?? 0,
      items: (ideas.data ?? []).map((i) => ({
        code: i.idea_code,
        title: i.title,
        stage: i.stage,
      })),
    },
  };
}