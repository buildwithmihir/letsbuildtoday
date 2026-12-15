import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import CountUp from "@/components/ui/CountUp";
import { createClient } from "@/lib/supabase/server";
import { KIND_LABEL } from "@/lib/impact";

export const metadata: Metadata = {
  title: "Impact & Transparency",
  description:
    "Verified numbers, reports and achievements from Let’s Build Today. Every number is entered and checked by our team.",
};

export const dynamic = "force-dynamic";

const fmt = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default async function ImpactPage() {
  const supabase = await createClient();

  const [{ data: stats }, { data: items }] = await Promise.all([
    supabase
      .from("impact_stats")
      .select("id, label, value, note")
      .eq("is_public", true)
      .order("display_order")
      .order("label"),
    supabase
      .from("impact_reports")
      .select("id, title, kind, year, achieved_on, summary, file_url, created_at")
      .eq("is_public", true)
      .order("year", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
  ]);

  const reports = (items ?? []).filter((r) => r.kind !== "achievement");
  const achievements = (items ?? [])
    .filter((r) => r.kind === "achievement")
    .sort((a, b) =>
      (b.achieved_on ?? b.created_at.slice(0, 10)).localeCompare(a.achieved_on ?? a.created_at.slice(0, 10))
    );

  const nothing = (stats ?? []).length === 0 && (items ?? []).length === 0;

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90" />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Impact &amp; transparency</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              What we have done, in the open.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              These numbers are entered and checked by our team. They are never
              estimated or inflated. Reports are here for anyone to read.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px] space-y-20 pb-8">
          {nothing && (
            <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                Verified numbers and reports will be published here soon.
              </p>
            </div>
          )}

          {(stats ?? []).length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {(stats ?? []).map((s, i) => (
                <li key={s.id}>
                  <Reveal delay={(i % 3) * 0.08} className="h-full">
                    <div className="h-full rounded-[1.8rem] bg-foreground p-8 text-white">
                      <p className="font-heading text-[clamp(2.8rem,6vw,4.4rem)] font-extrabold leading-none tracking-tight text-sun">
                        <CountUp value={Number(s.value)} />
                      </p>
                      <p className="mt-4 text-lg font-bold">{s.label}</p>
                      {s.note && <p className="mt-1 text-sm text-white/65">{s.note}</p>}
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          )}

          {reports.length > 0 && (
            <div>
              <Reveal>
                <p className="eyebrow text-brand">Reports</p>
                <h2 className="mt-3 font-heading text-[clamp(1.8rem,3.6vw,2.6rem)] font-extrabold tracking-[-0.035em]">
                  Read the details
                </h2>
              </Reveal>
              <ul className="mt-8 grid gap-4 md:grid-cols-2">
                {reports.map((r) => (
                  <li key={r.id}>
                    <Reveal className="h-full">
                      <div className="flex h-full flex-col rounded-[1.5rem] border border-line bg-card p-6">
                        <p className="text-xs font-bold uppercase tracking-wider text-brand">
                          {KIND_LABEL[r.kind] ?? r.kind}
                          {r.year ? ` · ${r.year}` : ""}
                        </p>
                        <h3 className="mt-2 font-heading text-xl font-extrabold">{r.title}</h3>
                        {r.summary && <p className="mt-2 text-[15px] leading-relaxed text-muted">{r.summary}</p>}
                        {r.file_url && (
                          <a
                            href={r.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-5 inline-block w-fit rounded-full border border-line px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                          >
                            Download ↗
                          </a>
                        )}
                      </div>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {achievements.length > 0 && (
            <div>
              <Reveal>
                <p className="eyebrow text-brand">Achievements</p>
                <h2 className="mt-3 font-heading text-[clamp(1.8rem,3.6vw,2.6rem)] font-extrabold tracking-[-0.035em]">
                  Milestones so far
                </h2>
              </Reveal>
              <ul className="mt-8 space-y-6 border-l-2 border-line pl-6">
                {achievements.map((a) => (
                  <li key={a.id} className="relative">
                    <span aria-hidden="true" className="absolute -left-[1.92rem] top-1.5 h-3.5 w-3.5 rounded-full bg-brand" />
                    {a.achieved_on && <p className="text-sm font-bold text-muted">{fmt(a.achieved_on)}</p>}
                    <h3 className="font-heading text-xl font-extrabold">{a.title}</h3>
                    {a.summary && <p className="mt-1 text-[16px] leading-relaxed text-foreground/85">{a.summary}</p>}
                    {a.file_url && (
                      <a href={a.file_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-bold text-brand underline-offset-4 hover:underline">
                        Read more ↗
                      </a>
                    )}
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