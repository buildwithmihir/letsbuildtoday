import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import {
  IDEA_PAGE_SIZE,
  STAGES,
  listPublicIdeas,
  type IdeaCard,
} from "@/lib/public-ideas";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Ideas & Solutions",
  description:
    "Practical ideas shared by young people and communities to solve real problems. See what is being considered, built and delivered.",
};

export const dynamic = "force-dynamic";

const STAGE_STYLE: Record<string, string> = {
  under_consideration: "bg-sky-100 text-sky-800",
  being_implemented: "bg-amber-100 text-amber-800",
  implemented: "bg-emerald-100 text-emerald-800",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const control =
  "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function Card({ idea, index, big = false }: { idea: IdeaCard; index: number; big?: boolean }) {
  return (
    <Reveal delay={(index % 3) * 0.08} className="h-full">
      <article
        className={`relative flex h-full flex-col rounded-[1.6rem] border p-6 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5 ${
          big ? "border-transparent bg-foreground text-white" : "border-line bg-card"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {idea.categoryName && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                big ? "bg-white/15 text-white" : "bg-brand/15 text-brand-dark"
              }`}
            >
              {idea.categoryName}
            </span>
          )}
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              STAGE_STYLE[idea.stage] ?? "bg-line"
            }`}
          >
            {IDEA_STAGE_LABEL[idea.stage] ?? idea.stage}
          </span>
        </div>

        <h2 className="mt-4 font-heading text-xl font-extrabold leading-snug">
          <Link
            href={`/ideas/${idea.code}`}
            className="after:absolute after:inset-0 after:rounded-[1.6rem]"
          >
            {idea.title}
          </Link>
        </h2>
        <p className={`mt-3 text-[15px] leading-relaxed ${big ? "text-white/75" : "text-muted"}`}>
          {idea.summary}
        </p>

        <div className="mt-auto flex items-center justify-between pt-5 text-sm">
          <span className={big ? "text-white/70" : "text-muted"}>
            {idea.by ? `By ${idea.by}` : "Shared by a community member"}
          </span>
          <span className={`font-bold ${big ? "text-sun" : "text-brand"}`}>Read idea →</span>
        </div>
      </article>
    </Reveal>
  );
}

export default async function IdeasPage({ searchParams }: Props) {
  const sp = await searchParams;

  const supabase = await createClient();
  const { data: sectors } = await supabase
    .from("sectors")
    .select("slug, name")
    .eq("is_active", true)
    .order("display_order");

  const q = one(sp.q).trim().slice(0, 60);
  const category = (sectors ?? []).some((s) => s.slug === one(sp.category)) ? one(sp.category) : "";
  const stage = (STAGES as readonly string[]).includes(one(sp.stage)) ? one(sp.stage) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { items, total, featured } = await listPublicIdeas({ q, category, stage, page });
  const totalPages = Math.max(1, Math.ceil(total / IDEA_PAGE_SIZE));
  const filtered = Boolean(q || category || stage);
  const from = (page - 1) * IDEA_PAGE_SIZE;

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, category, stage, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/ideas?${s}` : "/ideas";
  };

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Ideas &amp; solutions</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Ideas that turn into action.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Practical ideas shared by young people and communities. See what is
              being considered, what is being built and what has been delivered.
            </p>
          </Reveal>
          <Reveal delay={0.3} className="mt-8 flex flex-wrap gap-3">
            <Button href="/submit-idea" arrow>
              Have an idea? Share it with us
            </Button>
            <Button href="/problems" variant="outline">
              Explore problems
            </Button>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          {featured.length > 0 && (
            <div className="mb-12">
              <p className="eyebrow mb-5 text-brand">Featured ideas</p>
              <ul className="grid gap-6 md:grid-cols-3">
                {featured.map((idea, i) => (
                  <li key={idea.code}>
                    <Card idea={idea} index={i} big />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            method="get"
            action="/ideas"
            className="grid gap-3 rounded-[1.5rem] border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_220px_200px_auto]"
          >
            <div>
              <label htmlFor="q" className="sr-only">Search</label>
              <input id="q" name="q" defaultValue={q} placeholder="Search ideas" className={control} />
            </div>
            <div>
              <label htmlFor="category" className="sr-only">Category</label>
              <select id="category" name="category" defaultValue={category} className={control}>
                <option value="">All categories</option>
                {(sectors ?? []).map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stage" className="sr-only">Stage</label>
              <select id="stage" name="stage" defaultValue={stage} className={control}>
                <option value="">Any stage</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>{IDEA_STAGE_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Apply
              </button>
              {filtered && (
                <Link
                  href="/ideas"
                  className="rounded-xl border border-line px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                >
                  Clear
                </Link>
              )}
            </div>
          </form>

          <p className="mt-6 text-sm font-semibold text-muted" aria-live="polite">
            {total === 0
              ? "No ideas found"
              : `Showing ${from + 1}–${Math.min(from + IDEA_PAGE_SIZE, total)} of ${total}`}
          </p>

          {items.length === 0 ? (
            <div className="mt-6 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                {filtered ? "No ideas match these filters." : "No ideas have been published yet."}
              </p>
              <p className="mt-2 text-muted">
                {filtered ? "Try clearing the search or changing the filters." : "Be the first to share one."}
              </p>
              <div className="mt-6">
                <Button href="/submit-idea" arrow>Share an idea</Button>
              </div>
            </div>
          ) : (
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((idea, i) => (
                <li key={idea.code}>
                  <Card idea={idea} index={i} />
                </li>
              ))}
            </ul>
          )}

          {totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-between" aria-label="Pagination">
              {page > 1 ? (
                <Link
                  href={link({ page: String(page - 1) })}
                  className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
                >
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm font-semibold text-muted">
                Page {page} of {totalPages}
              </span>
              {page < totalPages ? (
                <Link
                  href={link({ page: String(page + 1) })}
                  className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand"
                >
                  Next →
                </Link>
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