import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { searchSite } from "@/lib/public-search";

export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const groups = q.length >= 2 ? await searchSite(q) : [];
  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-3xl">
        <Reveal y={20}>
          <p className="eyebrow text-brand">Search</p>
          <h1 className="mt-5 font-heading text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
            Find anything.
          </h1>
        </Reveal>

        <form method="get" action="/search" className="mt-10 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="q" className="sr-only">
              Search the website
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              autoFocus
              placeholder="Search problems, ideas, events, updates…"
              className="w-full rounded-full border border-line bg-card px-6 py-4 text-[16px] outline-none transition-colors placeholder:text-foreground/35 focus:border-brand focus:ring-4 focus:ring-brand/15"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-brand px-8 py-4 text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(226,89,15,0.7)] transition-colors hover:bg-brand-dark"
          >
            Search
          </button>
        </form>

        <div className="mt-10" aria-live="polite">
          {q.length > 0 && q.length < 2 && (
            <p className="text-muted">Type at least 2 letters.</p>
          )}

          {q.length >= 2 && total === 0 && (
            <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-14 text-center">
              <p className="font-heading text-xl font-bold">
                Nothing found for &ldquo;{q}&rdquo;.
              </p>
              <p className="mt-2 text-muted">
                Try a shorter word, or browse{" "}
                <Link href="/problems" className="font-bold text-brand underline-offset-4 hover:underline">
                  problems
                </Link>{" "}
                and{" "}
                <Link href="/ideas" className="font-bold text-brand underline-offset-4 hover:underline">
                  ideas
                </Link>
                .
              </p>
            </div>
          )}

          {total > 0 && (
            <>
              <p className="text-sm font-semibold text-muted">
                {total} {total === 1 ? "result" : "results"} for &ldquo;{q}&rdquo;
              </p>
              <div className="mt-6 space-y-10">
                {groups.map((g) => (
                  <section key={g.key} aria-labelledby={`g-${g.key}`}>
                    <h2 id={`g-${g.key}`} className="font-heading text-2xl font-extrabold">
                      {g.label}
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {g.hits.map((h) => (
                        <li key={h.href}>
                          <Link
                            href={h.href}
                            className="block rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-brand"
                          >
                            <span className="block font-bold">{h.title}</span>
                            {h.meta && (
                              <span className="mt-0.5 block text-sm text-muted">{h.meta}</span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}