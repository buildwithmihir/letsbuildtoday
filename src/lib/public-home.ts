import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { listPublicProblems, type ProblemCard } from "@/lib/public-problems";
import { listPublicIdeas, type IdeaCard } from "@/lib/public-ideas";
import { listPublicEvents, type EventCard } from "@/lib/public-events";

export type HomeStat = {
  id: string;
  label: string;
  value: number;
  note: string | null;
};

export type HomeUpdate = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  important: boolean;
  publishAt: string;
  chapterName: string;
};

export type HomeData = {
  stats: HomeStat[];
  problems: ProblemCard[];
  ideas: IdeaCard[];
  events: EventCard[];
  updates: HomeUpdate[];
};

// If one part fails (for example the database is slow), the home page still
// shows everything else instead of crashing.
async function safe<T>(task: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await task();
  } catch (e) {
    console.error("home data failed:", e);
    return fallback;
  }
}

function excerpt(text: string, max = 140): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

export async function getHomeData(): Promise<HomeData> {
  const db = createAdminClient();
  const nowIso = new Date().toISOString();

  const [stats, problems, ideas, events, updates] = await Promise.all([
    // numbers typed in by an admin (public ones only)
    safe(async (): Promise<HomeStat[]> => {
      const { data } = await db
        .from("impact_stats")
        .select("id, label, value, note")
        .eq("is_public", true)
        .order("display_order")
        .order("label")
        .limit(4);
      return (data ?? []).map((s) => ({
        id: s.id,
        label: s.label,
        value: Number(s.value),
        note: s.note,
      }));
    }, []),

    // latest verified and published problems
    safe(async () => {
      const res = await listPublicProblems({
        q: "",
        category: "",
        state: "",
        district: "",
        status: "",
        sort: "latest",
        page: 1,
      });
      return res.items.slice(0, 3);
    }, [] as ProblemCard[]),

    // featured ideas first, otherwise the latest approved ones
    safe(async () => {
      const res = await listPublicIdeas({ q: "", category: "", stage: "", page: 1 });
      return (res.featured.length > 0 ? res.featured : res.items).slice(0, 3);
    }, [] as IdeaCard[]),

    // ongoing and upcoming events (soonest first)
    safe(async () => {
      const all = await listPublicEvents();
      const rank = { ongoing: 0, upcoming: 1, past: 2 } as const;
      return all
        .filter((e) => e.phase !== "past")
        .sort(
          (a, b) =>
            rank[a.phase] - rank[b.phase] ||
            new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
        )
        .slice(0, 3);
    }, [] as EventCard[]),

    // latest announcements that are already due
    safe(async (): Promise<HomeUpdate[]> => {
      const { data } = await db
        .from("announcements")
        .select("slug, title, body, category, is_important, publish_at, chapters(name)")
        .eq("status", "published")
        .lte("publish_at", nowIso)
        .order("publish_at", { ascending: false })
        .limit(3);
      return (data ?? []).map((a) => {
        const ch = Array.isArray(a.chapters) ? a.chapters[0] : a.chapters;
        return {
          slug: a.slug,
          title: a.title,
          excerpt: excerpt(a.body),
          category: a.category,
          important: a.is_important,
          publishAt: a.publish_at,
          chapterName: ch?.name ?? "National",
        };
      });
    }, []),
  ]);

  return { stats, problems, ideas, events, updates };
}