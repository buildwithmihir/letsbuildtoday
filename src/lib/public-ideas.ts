import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const IDEA_PAGE_SIZE = 12;
export const STAGES = ["under_consideration", "being_implemented", "implemented"] as const;

// The submitter's email, the internal remarks and the review details are NOT
// in these lists on purpose. The name is only used when show_name is true.
const CARD_COLS =
  "idea_code, title, category, proposed_solution, stage, is_featured, show_name, submitter_name, created_at";

export type IdeaCard = {
  code: string;
  title: string;
  summary: string;
  category: string;
  categoryName: string;
  stage: string;
  featured: boolean;
  by: string | null;
  createdAt: string;
};

export type IdeaFilters = {
  q: string;
  category: string;
  stage: string;
  page: number;
};

const clean = (s: string) => s.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

function summarize(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

type CardRow = {
  idea_code: string;
  title: string;
  category: string;
  proposed_solution: string;
  stage: string;
  is_featured: boolean;
  show_name: boolean;
  submitter_name: string;
  created_at: string;
};

function toCard(r: CardRow, names: Map<string, string>): IdeaCard {
  return {
    code: r.idea_code,
    title: r.title,
    summary: summarize(r.proposed_solution),
    category: r.category,
    categoryName: names.get(r.category) ?? "",
    stage: r.stage,
    featured: r.is_featured,
    by: r.show_name ? r.submitter_name : null,
    createdAt: r.created_at,
  };
}

export async function listPublicIdeas(
  f: IdeaFilters
): Promise<{ items: IdeaCard[]; total: number; featured: IdeaCard[] }> {
  const db = createAdminClient();
  const from = (f.page - 1) * IDEA_PAGE_SIZE;

  let query = db
    .from("ideas")
    .select(CARD_COLS, { count: "exact" })
    .eq("is_public", true)
    .eq("review_status", "approved");
  if (f.category) query = query.eq("category", f.category);
  if (f.stage) query = query.eq("stage", f.stage);
  const term = clean(f.q).slice(0, 60);
  if (term) {
    query = query.or(
      `title.ilike.%${term}%,proposed_solution.ilike.%${term}%,explanation.ilike.%${term}%`
    );
  }

  const noFilters = !f.q && !f.category && !f.stage && f.page === 1;

  const [{ data, count }, { data: sectors }, featuredRes] = await Promise.all([
    query
      .order("created_at", { ascending: false })
      .order("idea_code")
      .range(from, from + IDEA_PAGE_SIZE - 1),
    db.from("sectors").select("slug, name"),
    noFilters
      ? db
          .from("ideas")
          .select(CARD_COLS)
          .eq("is_public", true)
          .eq("review_status", "approved")
          .eq("is_featured", true)
          .order("created_at", { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [] as CardRow[] }),
  ]);

  const names = new Map((sectors ?? []).map((s) => [s.slug, s.name]));
  return {
    total: count ?? 0,
    items: ((data ?? []) as CardRow[]).map((r) => toCard(r, names)),
    featured: ((featuredRes.data ?? []) as CardRow[]).map((r) => toCard(r, names)),
  };
}

export type PublicIdea = {
  code: string;
  title: string;
  categoryName: string;
  explanation: string;
  proposedSolution: string;
  expectedImpact: string;
  resources: string;
  stage: string;
  by: string | null;
  createdAt: string;
  problem: { code: string; title: string } | null;
  updates: { stage: string; note: string | null; at: string }[];
};

export async function getPublicIdea(code: string): Promise<PublicIdea | null> {
  const db = createAdminClient();

  const { data: i } = await db
    .from("ideas")
    .select(
      "id, idea_code, title, category, problem_id, explanation, proposed_solution, expected_impact, resources, stage, show_name, submitter_name, created_at"
    )
    .eq("idea_code", code)
    .eq("is_public", true)
    .eq("review_status", "approved")
    .maybeSingle();
  if (!i) return null;

  const [{ data: sector }, { data: updates }, problemRes] = await Promise.all([
    db.from("sectors").select("name").eq("slug", i.category).maybeSingle(),
    db
      .from("idea_updates")
      .select("stage, note, created_at")
      .eq("idea_id", i.id)
      .eq("is_public", true)
      .order("created_at", { ascending: true })
      .limit(50),
    i.problem_id
      ? db
          .from("problems")
          .select("problem_code, title")
          .eq("id", i.problem_id)
          .eq("is_public", true)
          .eq("review_status", "verified")
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const p = problemRes.data as { problem_code: string; title: string } | null;

  return {
    code: i.idea_code,
    title: i.title,
    categoryName: sector?.name ?? "",
    explanation: i.explanation,
    proposedSolution: i.proposed_solution,
    expectedImpact: i.expected_impact,
    resources: i.resources ?? "",
    stage: i.stage,
    by: i.show_name ? i.submitter_name : null,
    createdAt: i.created_at,
    problem: p ? { code: p.problem_code, title: p.title } : null,
    updates: (updates ?? []).map((u) => ({
      stage: u.stage,
      note: u.note,
      at: u.created_at,
    })),
  };
}

// Public ideas that respond to one (already public) problem.
export async function getIdeasForProblem(
  problemCode: string
): Promise<{ code: string; title: string; stage: string }[]> {
  const db = createAdminClient();
  const { data: p } = await db
    .from("problems")
    .select("id")
    .eq("problem_code", problemCode)
    .maybeSingle();
  if (!p) return [];

  const { data } = await db
    .from("ideas")
    .select("idea_code, title, stage")
    .eq("problem_id", p.id)
    .eq("is_public", true)
    .eq("review_status", "approved")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(6);

  return (data ?? []).map((r) => ({ code: r.idea_code, title: r.title, stage: r.stage }));
}

// The title of a public problem (used to prefill the idea form), or null.
export async function getProblemTitle(code: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("problems")
    .select("title")
    .eq("problem_code", code)
    .eq("is_public", true)
    .eq("review_status", "verified")
    .maybeSingle();
  return data?.title ?? null;
}