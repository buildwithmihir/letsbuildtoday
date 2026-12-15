import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { createClient } from "@/lib/supabase/server";
import { ANNOUNCEMENT_CATEGORIES, CATEGORY_LABEL } from "@/lib/impact";

export const metadata: Metadata = {
  title: "Latest Updates",
  description:
    "Announcements, notices, chapter news, opportunities and event announcements from Let’s Build Today.",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 12;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const excerpt = (text: string, max = 170) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, "") + "…";
};

export default async function UpdatesPage({ searchParams }: Props) {
  const sp = await searchParams;
  const category = ANNOUNCEMENT_CATEGORIES.some((c) => c.value === one(sp.category))
    ? one(sp.category)
    : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const supabase = await createClient();
  // explicit filters: only published AND already due (a logged-in admin must not see drafts here)
  let query = supabase
    .from("announcements")
    .select("slug, title, body, category, is_important, publish_at, chapters(name)", { count: "exact" })
    .eq("status", "published")
    .lte("publish_at", new Date().toISOString());
  if (category) query = query.eq("category", category);

  const { data, count } = await query
    .order("publish_at", { ascending: false })
    .order("slug")
    .range(from, from + PAGE_SIZE - 1);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { category, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/updates?${s}` : "/updates";
  };

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90" />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Latest updates</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              What is new.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Announcements, notices, chapter news and opportunities.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Category">
            {[{ value: "", label: "All" }, ...ANNOUNCEMENT_CATEGORIES].map((c) => (
              <Link
                key={c.label}
                href={link({ category: c.value, page: "" })}
                role="tab"
                aria-selected={c.value === category}
                className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                  c.value === category
                    ? "border-foreground bg-foreground text-white"
                    : "border-line bg-card hover:border-brand hover:text-brand"
                }`}
              >
                {c.label}
              </Link>
            ))}
          </div>

          {(data ?? []).length === 0 ? (
            <div className="mt-8 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                {category ? "No updates in this category yet." : "No updates have been posted yet."}
              </p>
            </div>
          ) : (
            <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {(data ?? []).map((a, i) => {
                const ch = Array.isArray(a.chapters) ? a.chapters[0] : a.chapters;
                return (
                  <li key={a.slug}>
                    <Reveal delay={(i % 3) * 0.08} className="h-full">
                      <article className="relative flex h-full flex-col rounded-[1.6rem] border border-line bg-card p-6 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="rounded-full bg-brand/15 px-3 py-1 text-brand-dark">{CATEGORY_LABEL[a.category] ?? a.category}</span>
                          {a.is_important && <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">Important</span>}
                        </div>
                        <h2 className="mt-4 font-heading text-xl font-extrabold leading-snug">
                          <Link href={`/updates/${a.slug}`} className="after:absolute after:inset-0 after:rounded-[1.6rem]">
                            {a.title}
                          </Link>
                        </h2>
                        <p className="mt-3 text-[15px] leading-relaxed text-muted">{excerpt(a.body)}</p>
                        <p className="mt-auto pt-5 text-sm text-muted">
                          {fmt(a.publish_at)} · {ch?.name ?? "National"}
                        </p>
                      </article>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
          )}

          {totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-between" aria-label="Pagination">
              {page > 1 ? (
                <Link href={link({ page: String(page - 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">← Previous</Link>
              ) : (
                <span />
              )}
              <span className="text-sm font-semibold text-muted">Page {page} of {totalPages}</span>
              {page < totalPages ? (
                <Link href={link({ page: String(page + 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">Next →</Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}