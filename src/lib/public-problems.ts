import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const PAGE_SIZE = 12;
export const PROGRESS_VALUES = [
  "reported",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
] as const;
export const SORTS = ["latest", "oldest", "category"] as const;

const BUCKET = "problem-uploads";

// Only these columns are ever read for public pages. The reporter's name,
// email and phone, the landmark and the internal remarks are NOT in these
// lists on purpose.
const LIST_COLUMNS =
  "problem_code, title, category, description, state, district, progress, created_at";
const DETAIL_COLUMNS =
  "id, problem_code, title, category, description, state, district, locality, progress, created_at, updated_at";

export type ProblemCard = {
  code: string;
  title: string;
  summary: string;
  category: string;
  categoryName: string;
  state: string;
  district: string;
  progress: string;
  createdAt: string;
};

export type ProblemFilters = {
  q: string;
  category: string;
  state: string;
  district: string;
  status: string;
  sort: string;
  page: number;
};

export type PublicProblem = {
  code: string;
  title: string;
  description: string;
  categoryName: string;
  state: string;
  district: string;
  locality: string;
  progress: string;
  createdAt: string;
  updatedAt: string;
  updates: { progress: string; note: string | null; at: string }[];
  images: { url: string }[];
  documents: { url: string }[];
};

// remove characters that have a special meaning in a search filter
const clean = (s: string) =>
  s.replace(/[%,()*\\"':;]/g, " ").replace(/\s+/g, " ").trim();

function summarize(text: string, max = 170): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

export async function listPublicProblems(
  f: ProblemFilters
): Promise<{ items: ProblemCard[]; total: number }> {
  const db = createAdminClient();
  const from = (f.page - 1) * PAGE_SIZE;

  let query = db
    .from("problems")
    .select(LIST_COLUMNS, { count: "exact" })
    .eq("is_public", true)
    .eq("review_status", "verified");

  if (f.category) query = query.eq("category", f.category);
  if (f.state) query = query.eq("state", f.state);
  if (f.district) query = query.eq("district", f.district);
  if (f.status) query = query.eq("progress", f.status);

  const term = clean(f.q).slice(0, 60);
  if (term) {
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  }

  if (f.sort === "oldest") {
    query = query.order("created_at", { ascending: true });
  } else if (f.sort === "category") {
    query = query
      .order("category")
      .order("created_at", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data, count } = await query
    .order("problem_code")
    .range(from, from + PAGE_SIZE - 1);

  const { data: sectors } = await db.from("sectors").select("slug, name");
  const names = new Map((sectors ?? []).map((s) => [s.slug, s.name]));

  return {
    total: count ?? 0,
    items: (data ?? []).map((p) => ({
      code: p.problem_code,
      title: p.title,
      summary: summarize(p.description),
      category: p.category,
      categoryName: names.get(p.category) ?? "",
      state: p.state,
      district: p.district,
      progress: p.progress,
      createdAt: p.created_at,
    })),
  };
}

// What the filter drop-downs offer: only states and districts that really have
// a published problem, and all active sectors.
export async function getFilterOptions(): Promise<{
  states: string[];
  districts: Record<string, string[]>;
  sectors: { slug: string; name: string }[];
}> {
  const db = createAdminClient();

  const [{ data: places }, { data: sectors }] = await Promise.all([
    db
      .from("problems")
      .select("state, district")
      .eq("is_public", true)
      .eq("review_status", "verified")
      .limit(5000),
    db
      .from("sectors")
      .select("slug, name")
      .eq("is_active", true)
      .order("display_order"),
  ]);

  const map = new Map<string, Set<string>>();
  for (const p of places ?? []) {
    if (!map.has(p.state)) map.set(p.state, new Set());
    map.get(p.state)!.add(p.district);
  }

  const districts: Record<string, string[]> = {};
  for (const [state, set] of map) districts[state] = [...set].sort();

  return {
    states: [...map.keys()].sort(),
    districts,
    sectors: sectors ?? [],
  };
}

// One published problem, or null. Photos and documents are only included when
// an admin made that file public, and they come as links that expire in 1 hour.
export async function getPublicProblem(code: string): Promise<PublicProblem | null> {
  const db = createAdminClient();

  const { data: p } = await db
    .from("problems")
    .select(DETAIL_COLUMNS)
    .eq("problem_code", code)
    .eq("is_public", true)
    .eq("review_status", "verified")
    .maybeSingle();
  if (!p) return null;

  const [{ data: sector }, { data: updates }, { data: files }] = await Promise.all([
    db.from("sectors").select("name").eq("slug", p.category).maybeSingle(),
    db
      .from("problem_updates")
      .select("progress, note, created_at")
      .eq("problem_id", p.id)
      .eq("is_public", true)
      .order("created_at", { ascending: true })
      .limit(50),
    db
      .from("problem_files")
      .select("path, kind")
      .eq("problem_id", p.id)
      .eq("is_public", true)
      .order("created_at", { ascending: true }),
  ]);

  const images: { url: string }[] = [];
  const documents: { url: string }[] = [];

  const list = files ?? [];
  if (list.length > 0) {
    const { data: signed } = await db.storage
      .from(BUCKET)
      .createSignedUrls(
        list.map((f) => f.path),
        3600
      );
    for (const f of list) {
      const url = signed?.find((s) => s.path === f.path)?.signedUrl;
      if (!url) continue;
      if (f.kind === "image") images.push({ url });
      else documents.push({ url });
    }
  }

  return {
    code: p.problem_code,
    title: p.title,
    description: p.description,
    categoryName: sector?.name ?? "",
    state: p.state,
    district: p.district,
    locality: p.locality,
    progress: p.progress,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    updates: (updates ?? []).map((u) => ({
      progress: u.progress,
      note: u.note,
      at: u.created_at,
    })),
    images,
    documents,
  };
}