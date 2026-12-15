import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import SectorIcon from "@/components/agenda/SectorIcon";
import { getSector } from "@/lib/public-agenda";
import { parseLines, parsePairs } from "@/lib/content";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";

// always fresh: counts and lists change when problems and ideas are published
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? getSector(slug) : null
);

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) return {};
  const description = s.intro || s.description || undefined;
  return {
    title: s.name,
    description,
    openGraph: { title: s.name, description, type: "article" },
  };
}

const h2 =
  "font-heading text-[clamp(1.8rem,3.6vw,2.6rem)] font-extrabold leading-[1.02] tracking-[-0.035em]";

export default async function SectorPage({ params }: Props) {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) notFound();

  const challenges = parseLines(s.challenges);
  const priorities = parseLines(s.priorities);
  // resources are written as "Title: https://address", one per line
  const resources = parsePairs(s.resources).filter((r) => /^https:\/\/\S+$/i.test(r.body));

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-12 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className="relative mx-auto max-w-4xl">
          <Link
            href="/agenda"
            className="text-sm font-bold text-brand underline-offset-4 hover:underline"
          >
            ← Development agenda
          </Link>
          <Reveal y={20} className="mt-6">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white">
              <SectorIcon name={s.icon} className="h-8 w-8" />
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-6 font-heading text-[clamp(2.6rem,6.4vw,5.2rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
              {s.name}
            </h1>
          </Reveal>
          {s.intro && (
            <Reveal delay={0.2}>
              <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted">{s.intro}</p>
            </Reveal>
          )}
        </div>
      </section>

      <div className="px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-4xl space-y-16 pb-8">
          {s.whyItMatters && (
            <Reveal>
              <div className="relative overflow-hidden rounded-[2rem] bg-foreground p-8 text-white sm:p-12">
                <span aria-hidden="true" className="absolute -bottom-16 -right-12 h-48 w-48 rounded-full bg-sun/90" />
                <span aria-hidden="true" className="absolute -bottom-8 -right-4 h-28 w-28 rounded-full bg-brand" />
                <p className="eyebrow relative text-sun">Why it matters</p>
                <p className="relative mt-5 max-w-2xl font-heading text-2xl font-bold leading-snug sm:text-3xl">
                  {s.whyItMatters}
                </p>
              </div>
            </Reveal>
          )}

          {challenges.length > 0 && (
            <div>
              <Reveal>
                <p className="eyebrow text-brand">Major challenges</p>
                <h2 className={`${h2} mt-3`}>What stands in the way</h2>
              </Reveal>
              <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                {challenges.map((c, i) => (
                  <li key={c}>
                    <Reveal delay={(i % 2) * 0.08} className="h-full">
                      <div className="flex h-full gap-4 rounded-[1.4rem] border border-line bg-card p-5">
                        <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
                        <p className="text-[16px] leading-relaxed">{c}</p>
                      </div>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {priorities.length > 0 && (
            <div>
              <Reveal>
                <p className="eyebrow text-brand">Key development priorities</p>
                <h2 className={`${h2} mt-3`}>Where effort matters most</h2>
              </Reveal>
              <ol className="mt-8 divide-y divide-line border-y border-line">
                {priorities.map((p, i) => (
                  <li key={p}>
                    <Reveal delay={i * 0.05} y={24}>
                      <div className="flex items-baseline gap-6 py-5">
                        <span className="font-heading text-3xl font-extrabold text-brand">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <p className="text-lg font-semibold sm:text-xl">{p}</p>
                      </div>
                    </Reveal>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Problems */}
          <div>
            <Reveal>
              <p className="eyebrow text-brand">From the ground</p>
              <h2 className={`${h2} mt-3`}>Problems reported in this area</h2>
            </Reveal>
            {s.problems.items.length === 0 ? (
              <Reveal>
                <p className="mt-6 rounded-[1.4rem] border border-dashed border-line bg-card/60 px-6 py-10 text-center text-muted">
                  No verified problems have been published in this area yet.
                </p>
              </Reveal>
            ) : (
              <ul className="mt-8 space-y-3">
                {s.problems.items.map((p) => (
                  <li key={p.code}>
                    <Link
                      href={`/problems/${p.code}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-brand"
                    >
                      <span>
                        <span className="block font-bold">{p.title}</span>
                        <span className="text-sm text-muted">
                          {p.district}, {p.state} · {fmt(p.createdAt)}
                        </span>
                      </span>
                      <span className="rounded-full bg-foreground/10 px-3 py-1 text-xs font-bold">
                        {PROBLEM_STATUS_LABEL[p.progress] ?? p.progress}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {s.problems.total > 0 && (
                <Button href={`/problems?category=${s.slug}`} variant="outline">
                  View all {s.problems.total} {s.problems.total === 1 ? "problem" : "problems"}
                </Button>
              )}
              <Button href="/submit-problem" arrow>
                Report a problem
              </Button>
            </div>
          </div>

          {/* Ideas */}
          <div>
            <Reveal>
              <p className="eyebrow text-brand">Ideas and solutions</p>
              <h2 className={`${h2} mt-3`}>How people want to solve it</h2>
            </Reveal>
            {s.ideas.items.length === 0 ? (
              <Reveal>
                <p className="mt-6 rounded-[1.4rem] border border-dashed border-line bg-card/60 px-6 py-10 text-center text-muted">
                  No ideas have been published in this area yet.
                </p>
              </Reveal>
            ) : (
              <ul className="mt-8 space-y-3">
                {s.ideas.items.map((i) => (
                  <li key={i.code}>
                    <Link
                      href={`/ideas/${i.code}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-brand"
                    >
                      <span className="font-bold">{i.title}</span>
                      <span className="rounded-full bg-foreground/10 px-3 py-1 text-xs font-bold">
                        {IDEA_STAGE_LABEL[i.stage] ?? i.stage}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {s.ideas.total > 0 && (
                <Button href={`/ideas?category=${s.slug}`} variant="outline">
                  View all {s.ideas.total} {s.ideas.total === 1 ? "idea" : "ideas"}
                </Button>
              )}
              <Button href="/submit-idea" arrow>
                Share an idea
              </Button>
            </div>
          </div>

          {resources.length > 0 && (
            <div>
              <Reveal>
                <p className="eyebrow text-brand">Reports &amp; resources</p>
                <h2 className={`${h2} mt-3`}>Learn more</h2>
              </Reveal>
              <ul className="mt-6 flex flex-wrap gap-3">
                {resources.map((r) => (
                  <li key={r.body}>
                    <a
                      href={r.body}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block rounded-full border border-line bg-card px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                    >
                      {r.title} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}