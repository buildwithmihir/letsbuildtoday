import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/server";
import { getSiteContent, parseLines, parsePairs } from "@/lib/content";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Let’s Build Today is a youth-led development and problem-solving initiative. Learn why we exist, what we believe and how we work.",
};

function Heading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-12 max-w-2xl">
      <p className="eyebrow text-brand">{eyebrow}</p>
      <h2 className="mt-4 font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
        {title}
      </h2>
    </div>
  );
}

const section = "px-5 py-16 sm:px-8 lg:px-12 lg:py-24";
const inner = "mx-auto max-w-[1400px]";

export default async function AboutPage() {
  const c = await getSiteContent();
  const supabase = await createClient();

  // Leadership: people with no chapter, or attached to the national chapter
  const { data: national } = await supabase
    .from("chapters")
    .select("id")
    .eq("slug", "india")
    .maybeSingle();

  let peopleQuery = supabase
    .from("people")
    .select("id, name, designation, photo_url, bio")
    .eq("is_active", true)
    .order("display_order")
    .order("name");
  peopleQuery = national
    ? peopleQuery.or(`chapter_id.is.null,chapter_id.eq.${national.id}`)
    : peopleQuery.is("chapter_id", null);
  const { data: people } = await peopleQuery;

  const objectives = parseLines(c.objectives);
  const steps = parsePairs(c.approach_steps);
  const values = parsePairs(c.values);
  const doing = parsePairs(c.what_we_do);
  const goals = parseLines(c.long_term_goals);

  return (
    <>
      {/* 1. Introduction */}
      <section className="relative overflow-hidden px-5 pb-16 pt-36 sm:px-8 lg:px-12 lg:pb-24 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className={`${inner} relative`}>
          <Reveal y={20}>
            <p className="eyebrow text-brand">{c.about_eyebrow}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7.4vw,6.4rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              {c.about_heading}
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-8 max-w-2xl text-xl leading-relaxed text-muted sm:text-[1.4rem]">
              {c.about_page_intro}
            </p>
          </Reveal>
        </div>
      </section>

      {/* 2. Why we exist */}
      <section className={section}>
        <div className={`${inner} grid gap-10 lg:grid-cols-2 lg:gap-24`}>
          <Reveal>
            <p className="eyebrow text-brand">Why we exist</p>
            <h2 className="mt-4 font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
              A gap worth closing
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="flex gap-6">
            <span aria-hidden="true" className="w-[3px] shrink-0 rounded-full bg-brand" />
            <p className="text-lg leading-relaxed text-muted sm:text-xl">
              {c.why_we_exist}
            </p>
          </Reveal>
        </div>
      </section>

      {/* 3 + 4. Vision and Mission */}
      <section className={section}>
        <div className={`${inner} grid gap-6 md:grid-cols-2 lg:gap-8`}>
          <Reveal>
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-[2rem] border border-line bg-card p-8 sm:p-12">
              <span aria-hidden="true" className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-sun/90" />
              <span aria-hidden="true" className="absolute -right-5 -top-5 h-24 w-24 rounded-full bg-brand" />
              <p className="eyebrow relative text-brand">Our Vision</p>
              <p className="relative mt-5 font-heading text-2xl font-bold leading-snug sm:text-3xl">
                {c.vision}
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.12}>
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-[2rem] bg-foreground p-8 text-white sm:p-12">
              <span aria-hidden="true" className="absolute -bottom-16 -right-12 h-48 w-48 rounded-full bg-sun/90" />
              <span aria-hidden="true" className="absolute -bottom-8 -right-4 h-28 w-28 rounded-full bg-brand" />
              <p className="eyebrow relative text-sun">Our Mission</p>
              <p className="relative mt-5 font-heading text-2xl font-bold leading-snug sm:text-3xl">
                {c.mission}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 5. Objectives */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <Heading eyebrow="Our objectives" title="What we are working towards" />
          </Reveal>
          <ol className="divide-y divide-line border-y border-line">
            {objectives.map((text, i) => (
              <li key={text}>
                <Reveal delay={i * 0.05} y={24}>
                  <div className="flex items-baseline gap-6 py-6 sm:gap-10">
                    <span className="font-heading text-3xl font-extrabold text-brand sm:text-4xl">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p className="text-lg font-semibold sm:text-2xl">{text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6. Approach */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <Heading eyebrow="Our approach" title="How the work happens" />
          </Reveal>
          <ol className="grid gap-5 md:grid-cols-5">
            {steps.map((step, i) => (
              <li key={step.title}>
                <Reveal delay={i * 0.08} className="h-full">
                  <div className="relative h-full rounded-[1.6rem] border border-line bg-card p-6">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand font-heading text-lg font-extrabold text-white">
                      {i + 1}
                    </span>
                    <h3 className="mt-5 font-heading text-xl font-extrabold">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-muted">
                      {step.body}
                    </p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 7. Values */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <Heading eyebrow="Our values" title="What we stand for" />
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={(i % 3) * 0.08} className="h-full">
                <div className="h-full rounded-[1.6rem] border border-line bg-card p-7 transition-transform duration-300 hover:-translate-y-1.5">
                  <span aria-hidden="true" className="block h-1.5 w-10 rounded-full bg-brand" />
                  <h3 className="mt-5 font-heading text-2xl font-extrabold">{v.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{v.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. What we do */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <Heading eyebrow="What we do" title="Ideas that turn into action" />
          </Reveal>
          <div className="grid gap-5 md:grid-cols-2">
            {doing.map((d, i) => (
              <Reveal key={d.title} delay={(i % 2) * 0.1} className="h-full">
                <div className="h-full rounded-[1.6rem] bg-foreground p-8 text-white">
                  <h3 className="font-heading text-2xl font-extrabold">{d.title}</h3>
                  <p className="mt-3 leading-relaxed text-white/75">{d.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Development philosophy */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <div className="relative overflow-hidden rounded-[2.2rem] border border-line bg-card px-8 py-14 sm:px-14 sm:py-20">
              <span aria-hidden="true" className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-sun/80" />
              <span aria-hidden="true" className="absolute -bottom-12 -right-6 h-44 w-44 rounded-full bg-brand" />
              <p className="eyebrow relative text-brand">Our development philosophy</p>
              <p className="relative mt-6 max-w-3xl font-heading text-[clamp(1.5rem,3.2vw,2.5rem)] font-bold leading-snug tracking-tight">
                {c.philosophy}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 10. Long-term goals */}
      <section className={section}>
        <div className={`${inner} grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24`}>
          <Reveal>
            <p className="eyebrow text-brand">Our long-term goals</p>
            <h2 className="mt-4 font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
              Where this is going
            </h2>
          </Reveal>
          <ul className="space-y-5">
            {goals.map((g, i) => (
              <li key={g}>
                <Reveal delay={i * 0.06} y={24}>
                  <div className="flex gap-4">
                    <svg
                      className="mt-1 h-6 w-6 shrink-0 text-brand"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    <p className="text-lg font-semibold sm:text-xl">{g}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 11. Leadership and organisation */}
      <section className={section}>
        <div className={inner}>
          <Reveal>
            <Heading eyebrow="Leadership and organisation" title="The people behind it" />
          </Reveal>

          {(people ?? []).length === 0 ? (
            <Reveal>
              <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
                <p className="font-heading text-xl font-bold">
                  Leadership profiles will be published here soon.
                </p>
              </div>
            </Reveal>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {(people ?? []).map((p, i) => (
                <Reveal key={p.id} delay={(i % 4) * 0.08} className="h-full">
                  <div className="h-full rounded-[1.6rem] border border-line bg-card p-3">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
                      {p.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.photo_url}
                          alt={p.name}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-foreground font-heading text-2xl font-extrabold text-white">
                            {p.name.trim().slice(0, 2).toUpperCase()}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-heading text-xl font-extrabold">{p.name}</h3>
                      <p className="mt-1 text-sm font-bold text-brand">{p.designation}</p>
                      {p.bio && (
                        <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-muted">
                          {p.bio}
                        </p>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          )}

          <Reveal className="mt-14">
            <Button href="/get-involved" arrow>
              Join the Movement
            </Button>
          </Reveal>
        </div>
      </section>
    </>
  );
}