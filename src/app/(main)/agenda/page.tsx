import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import SectorIcon from "@/components/agenda/SectorIcon";
import { listSectors } from "@/lib/public-agenda";

export const metadata: Metadata = {
  title: "Development Agenda",
  description:
    "The areas where Let’s Build Today works: education, healthcare, infrastructure, jobs, agriculture, environment, governance, technology, women and child development, and social development.",
};

export const dynamic = "force-dynamic";

export default async function AgendaPage() {
  const sectors = await listSectors();

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-12 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Development agenda</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Where we work.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Real development touches many parts of life. These are the areas
              we focus on. Open one to see the challenges, the priorities, and
              the problems and ideas people have shared.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          {sectors.length === 0 ? (
            <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                The development agenda will appear here soon.
              </p>
            </div>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {sectors.map((s, i) => (
                <li key={s.slug}>
                  <Reveal delay={(i % 3) * 0.08} className="h-full">
                    <article className="group relative flex h-full flex-col rounded-[1.8rem] border border-line bg-card p-7 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white transition-colors duration-300 group-hover:bg-foreground">
                        <SectorIcon name={s.icon} className="h-7 w-7" />
                      </span>
                      <h2 className="mt-6 font-heading text-2xl font-extrabold leading-snug">
                        <Link
                          href={`/agenda/${s.slug}`}
                          className="after:absolute after:inset-0 after:rounded-[1.8rem]"
                        >
                          {s.name}
                        </Link>
                      </h2>
                      {s.description && (
                        <p className="mt-3 text-[15px] leading-relaxed text-muted">
                          {s.description}
                        </p>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-6 text-sm">
                        <span className="font-semibold text-muted">
                          {s.problems} {s.problems === 1 ? "problem" : "problems"} ·{" "}
                          {s.ideas} {s.ideas === 1 ? "idea" : "ideas"}
                        </span>
                        <span className="font-bold text-brand">Explore more →</span>
                      </div>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          )}

          <Reveal className="mt-14 flex flex-wrap gap-3">
            <Button href="/submit-problem" arrow>
              Report a problem
            </Button>
            <Button href="/submit-idea" variant="outline">
              Share an idea
            </Button>
          </Reveal>
        </div>
      </section>
    </>
  );
}