import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import type { HomeData } from "@/lib/public-home";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";
import { KIND_LABEL, PHASE_LABEL, fmtDate, fmtDateTime } from "@/lib/events";
import { CATEGORY_LABEL } from "@/lib/impact";

const STATUS_STYLE: Record<string, string> = {
  reported: "bg-foreground/10 text-foreground/80",
  assigned: "bg-sky-100 text-sky-800",
  in_progress: "bg-amber-100 text-amber-800",
  resolved: "bg-emerald-100 text-emerald-800",
  closed: "bg-foreground/15 text-foreground/70",
};

const STAGE_STYLE: Record<string, string> = {
  under_consideration: "bg-sky-100 text-sky-800",
  being_implemented: "bg-amber-100 text-amber-800",
  implemented: "bg-emerald-100 text-emerald-800",
};

const PHASE_STYLE: Record<string, string> = {
  upcoming: "bg-sky-100 text-sky-800",
  ongoing: "bg-brand/15 text-brand-dark",
  past: "bg-foreground/10 text-foreground/70",
};

const cardBase =
  "relative flex h-full flex-col rounded-[1.6rem] border border-line bg-card p-6 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5";
const stretch = "after:absolute after:inset-0 after:rounded-[1.6rem]";

function Head({
  eyebrow,
  title,
  href,
  label,
}: {
  eyebrow: string;
  title: string;
  href: string;
  label: string;
}) {
  return (
    <Reveal>
      <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow text-brand">{eyebrow}</p>
          <h2 className="mt-3 font-heading text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {title}
          </h2>
        </div>
        <Button href={href} variant="outline" arrow>
          {label}
        </Button>
      </div>
    </Reveal>
  );
}

// z-30: every section sits above the ribbon so the text stays readable
const section = "relative z-30 px-5 pb-24 sm:px-8 lg:px-12 lg:pb-32";
const inner = "mx-auto max-w-[1400px]";

export default function HomeHighlights({
  data,
}: {
  data: Pick<HomeData, "problems" | "ideas" | "events" | "updates">;
}) {
  const { problems, ideas, events, updates } = data;

  return (
    <>
      {/* Problems */}
      {problems.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head
              eyebrow="From the ground"
              title="Real problems, reported by people."
              href="/problems"
              label="Explore all problems"
            />
            <ul className="grid gap-6 md:grid-cols-3">
              {problems.map((p, i) => (
                <li key={p.code}>
                  <Reveal delay={i * 0.08} className="h-full">
                    <article className={cardBase}>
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
                      <h3 className="mt-4 font-heading text-xl font-extrabold leading-snug">
                        <Link href={`/problems/${p.code}`} className={stretch}>
                          {p.title}
                        </Link>
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-muted">{p.summary}</p>
                      <p className="mt-auto pt-5 text-sm font-semibold">
                        {p.district}, {p.state}
                      </p>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Ideas */}
      {ideas.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head
              eyebrow="Ideas & solutions"
              title="Ideas that turn into action."
              href="/ideas"
              label="See all ideas"
            />
            <ul className="grid gap-6 md:grid-cols-3">
              {ideas.map((idea, i) => (
                <li key={idea.code}>
                  <Reveal delay={i * 0.08} className="h-full">
                    <article className={`${cardBase} !border-transparent !bg-foreground text-white`}>
                      <div className="flex flex-wrap items-center gap-2">
                        {idea.categoryName && (
                          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                            {idea.categoryName}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            STAGE_STYLE[idea.stage] ?? "bg-line text-foreground"
                          }`}
                        >
                          {IDEA_STAGE_LABEL[idea.stage] ?? idea.stage}
                        </span>
                      </div>
                      <h3 className="mt-4 font-heading text-xl font-extrabold leading-snug">
                        <Link href={`/ideas/${idea.code}`} className={stretch}>
                          {idea.title}
                        </Link>
                      </h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-white/75">{idea.summary}</p>
                      <div className="mt-auto flex items-center justify-between pt-5 text-sm">
                        <span className="text-white/70">
                          {idea.by ? `By ${idea.by}` : "Shared by a community member"}
                        </span>
                        <span className="font-bold text-sun">Read idea →</span>
                      </div>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Events */}
      {events.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head
              eyebrow="Events & initiatives"
              title="Come and take part."
              href="/events"
              label="All events"
            />
            <ul className="grid gap-6 md:grid-cols-3">
              {events.map((e, i) => {
                const where = [e.venue, e.city].filter(Boolean).join(", ");
                return (
                  <li key={e.slug}>
                    <Reveal delay={i * 0.08} className="h-full">
                      <article className={`${cardBase} overflow-hidden !p-0`}>
                        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
                          {e.posterUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={e.posterUrl}
                              alt=""
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center px-6 text-center font-heading text-xl font-extrabold text-foreground/30">
                              {KIND_LABEL[e.kind] ?? "Event"}
                            </span>
                          )}
                          <div className="absolute left-3 top-3 flex gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${PHASE_STYLE[e.phase]}`}
                            >
                              {PHASE_LABEL[e.phase]}
                            </span>
                            {e.regOpen && (
                              <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                                Registration open
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-1 flex-col p-6">
                          <h3 className="font-heading text-xl font-extrabold leading-snug">
                            <Link href={`/events/${e.slug}`} className={stretch}>
                              {e.title}
                            </Link>
                          </h3>
                          <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">
                            {e.summary}
                          </p>
                          <div className="mt-auto pt-5 text-sm text-muted">
                            <p className="font-semibold text-foreground">{fmtDateTime(e.startsAt)}</p>
                            <p>{[where, e.chapterName].filter(Boolean).join(" · ")}</p>
                          </div>
                        </div>
                      </article>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {/* Latest updates */}
      {updates.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head
              eyebrow="Latest updates"
              title="What is new."
              href="/updates"
              label="All updates"
            />
            <ul className="divide-y divide-line border-y border-line">
              {updates.map((u, i) => (
                <li key={u.slug}>
                  <Reveal delay={i * 0.06} y={24}>
                    <article className="relative flex flex-wrap items-start justify-between gap-4 py-6">
                      <div className="min-w-0 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="rounded-full bg-brand/15 px-3 py-1 text-brand-dark">
                            {CATEGORY_LABEL[u.category] ?? u.category}
                          </span>
                          {u.important && (
                            <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">
                              Important
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 font-heading text-xl font-extrabold leading-snug sm:text-2xl">
                          <Link
                            href={`/updates/${u.slug}`}
                            className="after:absolute after:inset-0"
                          >
                            {u.title}
                          </Link>
                        </h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-muted">{u.excerpt}</p>
                      </div>
                      <p className="text-sm font-semibold text-muted">
                        {fmtDate(u.publishAt)} · {u.chapterName}
                      </p>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}

// The big call-to-action at the end of the home page (always shown)
export function TakePartBanner() {
  return (
    <section className="relative z-30 px-5 sm:px-8 lg:px-12">
      <div className={inner}>
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.2rem] border border-line bg-card px-8 py-14 sm:px-14 sm:py-20">
            <span
              aria-hidden="true"
              className="absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-sun/85"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-14 -right-6 h-48 w-48 rounded-full bg-brand"
            />
            <div className="relative max-w-2xl">
              <p className="eyebrow text-brand">Take part</p>
              <h2 className="mt-4 font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
                See a problem? Have an idea? Start today.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted">
                Tell us what is going wrong around you, share how it could be
                fixed, or join your nearest chapter.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button href="/submit-problem" arrow>
                  Submit a Problem
                </Button>
                <Button href="/submit-idea" variant="outline">
                  Share an Idea
                </Button>
                <Button href="/get-involved" variant="ghost" arrow>
                  Get Involved
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}