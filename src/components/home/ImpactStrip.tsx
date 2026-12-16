import Reveal from "@/components/ui/Reveal";
import CountUp from "@/components/ui/CountUp";
import Button from "@/components/ui/Button";
import type { HomeStat } from "@/lib/public-home";

// Shows only numbers an admin typed in and made public.
// If there are none, nothing is shown (we never show made-up numbers).
export default function ImpactStrip({ stats }: { stats: HomeStat[] }) {
  if (stats.length === 0) return null;

  return (
    // z-30: sits above the ribbon
    <section className="relative z-30 px-5 pb-24 sm:px-8 lg:px-12 lg:pb-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.2rem] bg-foreground px-8 py-12 text-white sm:px-14 sm:py-16">
            <span
              aria-hidden="true"
              className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-sun/90"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-12 -right-4 h-40 w-40 rounded-full bg-brand"
            />

            <div className="relative flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-xl">
                <p className="eyebrow text-sun">Our impact</p>
                <h2 className="mt-3 font-heading text-[clamp(1.8rem,3.8vw,3rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
                  Verified numbers, shown in the open.
                </h2>
              </div>
              <Button href="/impact" variant="outline" className="!border-white/70 !text-white hover:!bg-white hover:!text-foreground">
                See all impact
              </Button>
            </div>

            <ul className="relative mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <li key={s.id}>
                  <p className="font-heading text-[clamp(2.6rem,5vw,4rem)] font-extrabold leading-none tracking-tight text-sun">
                    <CountUp value={s.value} />
                  </p>
                  <p className="mt-3 text-lg font-bold">{s.label}</p>
                  {s.note && <p className="mt-1 text-sm text-white/65">{s.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}