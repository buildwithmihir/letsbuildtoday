import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import {
  PAGE_SIZE,
  PROGRESS_VALUES,
  SORTS,
  getFilterOptions,
  listPublicProblems,
} from "@/lib/public-problems";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";

export const metadata: Metadata = {
  title: "Explore Problems",
  description:
    "Browse verified real-world problems reported from across India. Filter them by category and place, and follow how they progress.",
};

// always fresh: an admin can publish a problem at any moment
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  reported: "bg-foreground/10 text-foreground/80",
  assigned: "bg-sky-100 text-sky-800",
  in_progress: "bg-amber-100 text-amber-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-foreground/15 text-foreground/70",
};

const SORT_LABEL: Record<string, string> = {
  latest: "Latest first",
  oldest: "Oldest first",
  category: "By category",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const control =
  "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

export default async function ExplorePage({ searchParams }: Props) {
  const sp = await searchParams;
  const options = await getFilterOptions();

  // only accept values that really exist
  const q = one(sp.q).trim().slice(0, 60);
  const category = options.sectors.some((s) => s.slug === one(sp.category))
    ? one(sp.category)
    : "";
  const state = options.states.includes(one(sp.state)) ? one(sp.state) : "";
  const districtList = state
    ? (options.districts[state] ?? [])
    : [...new Set(Object.values(options.districts).flat())].sort();
  const district = districtList.includes(one(sp.district)) ? one(sp.district) : "";
  const status = (PROGRESS_VALUES as readonly string[]).includes(one(sp.status))
    ? one(sp.status)
    : "";
  const sort = (SORTS as readonly string[]).includes(one(sp.sort))
    ? one(sp.sort)
    : "latest";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { items, total } = await listPublicProblems({
    q,
    category,
    state,
    district,
    status,
    sort,
    page,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(q || category || state || district || status || sort !== "latest");

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = {
      q,
      category,
      state,
      district,
      status,
      sort: sort === "latest" ? "" : sort,
      page: String(page),
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/problems?${s}` : "/problems";
  };

  const from = (page - 1) * PAGE_SIZE;

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Explore problems</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Real problems. Real places.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              These problems were reported by people across the country and
              verified by our team. Find one near you, or report a new one.
            </p>
          </Reveal>
          <Reveal delay={0.3} className="mt-8 flex flex-wrap gap-3">
            <Button href="/submit-problem" arrow>
              Submit a Problem
            </Button>
            <Button href="/track" variant="outline">
              Track a report
            </Button>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          {/* Filters (a plain GET form: works without JavaScript) */}
          <form
            method="get"
            action="/problems"
            className="grid gap-3 rounded-[1.5rem] border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="q" className="sr-only">
                Search
              </label>
              <input
                id="q"
                name="q"
                defaultValue={q}
                placeholder="Search problems"
                className={control}
              />
            </div>
            <div>
              <label htmlFor="category" className="sr-only">
                Category
              </label>
              <select id="category" name="category" defaultValue={category} className={control}>
                <option value="">All categories</option>
                {options.sectors.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="state" className="sr-only">
                State
              </label>
              <select id="state" name="state" defaultValue={state} className={control}>
                <option value="">All states</option>
                {options.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="district" className="sr-only">
                District
              </label>
              <select id="district" name="district" defaultValue={district} className={control}>
                <option value="">All districts</option>
                {districtList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="status" className="sr-only">
                Status
              </label>
              <select id="status" name="status" defaultValue={status} className={control}>
                <option value="">Any status</option>
                {PROGRESS_VALUES.map((s) => (
                  <option key={s} value={s}>
                    {PROBLEM_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sort" className="sr-only">
                Sort
              </label>
              <select id="sort" name="sort" defaultValue={sort} className={control}>
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-5 lg:col-start-1">
              <button
                type="submit"
                className="rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Apply filters
              </button>
              {filtered && (
                <Link
                  href="/problems"
                  className="rounded-xl border border-line px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                >
                  Clear
                </Link>
              )}
            </div>
          </form>

          <p className="mt-6 text-sm font-semibold text-muted" aria-live="polite">
            {total === 0
              ? "No problems found"
              : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, total)} of ${total}`}
          </p>

          {items.length === 0 ? (
            <div className="mt-6 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                {filtered
                  ? "No problems match these filters."
                  : "No verified problems have been published yet."}
              </p>
              <p className="mt-2 text-muted">
                {filtered
                  ? "Try clearing the search or changing the filters."
                  : "Be the first to report a problem in your area."}
              </p>
              <div className="mt-6">
                <Button href="/submit-problem" arrow>
                  Submit a Problem
                </Button>
              </div>
            </div>
          ) : (
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p, i) => (
                <li key={p.code}>
                  <Reveal delay={(i % 3) * 0.08} className="h-full">
                    <article className="relative flex h-full flex-col rounded-[1.6rem] border border-line bg-card p-6 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.categoryName && (
                          <span className="rounded-full bg-brand/15 px-3 py-1 text-xs font-bold text-brand-dark">
                            {p.categoryName}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            STATUS_STYLE[p.progress] ?? "bg-line"
                          }`}
                        >
                          {PROBLEM_STATUS_LABEL[p.progress] ?? p.progress}
                        </span>
                      </div>

                      <h2 className="mt-4 font-heading text-xl font-extrabold leading-snug">
                        <Link
                          href={`/problems/${p.code}`}
                          className="after:absolute after:inset-0 after:rounded-[1.6rem]"
                        >
                          {p.title}
                        </Link>
                      </h2>
                      <p className="mt-3 text-[15px] leading-relaxed text-muted">
                        {p.summary}
                      </p>

                      <div className="mt-auto pt-5">
                        <p className="flex items-center gap-1.5 text-sm font-semibold">
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-brand"
                            aria-hidden="true"
                          >
                            <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" />
                            <circle cx="12" cy="10" r="2.5" />
                          </svg>
                          {p.district}, {p.state}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-sm text-muted">
                          <span>{fmt(p.createdAt)}</span>
                          <span className="font-bold text-brand">View details →</span>
                        </div>
                      </div>
                    </article>
                  </Reveal>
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