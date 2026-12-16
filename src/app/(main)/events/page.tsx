import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { listPublicEvents, type EventCard } from "@/lib/public-events";
import {
  EVENT_KINDS,
  KIND_LABEL,
  PHASE_LABEL,
  fmtDateTime,
} from "@/lib/events";

export const metadata: Metadata = {
  title: "Events & Initiatives",
  description:
    "Upcoming events, workshops, campaigns and initiatives from Let’s Build Today, and what we have done so far.",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

const PHASE_TABS = [
  { key: "", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "ongoing", label: "Ongoing" },
  { key: "past", label: "Past" },
];

const PHASE_STYLE: Record<string, string> = {
  upcoming: "bg-sky-100 text-sky-800",
  ongoing: "bg-brand/15 text-brand-dark",
  past: "bg-foreground/10 text-foreground/70",
};

const control =
  "rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function Card({ e, index }: { e: EventCard; index: number }) {
  const where = [e.venue, e.city].filter(Boolean).join(", ");
  return (
    <Reveal delay={(index % 3) * 0.08} className="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-line bg-card shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
          {e.posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={e.posterUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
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
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-brand/15 px-3 py-1 text-brand-dark">
              {KIND_LABEL[e.kind] ?? e.kind}
            </span>
            {e.featured && <span className="text-brand">★ Featured</span>}
          </div>
          <h2 className="mt-3 font-heading text-xl font-extrabold leading-snug">
            <Link
              href={`/events/${e.slug}`}
              className="after:absolute after:inset-0 after:rounded-[1.6rem]"
            >
              {e.title}
            </Link>
          </h2>
          <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-muted">
            {e.summary}
          </p>
          <div className="mt-auto pt-5 text-sm text-muted">
            <p className="font-semibold text-foreground">
              {fmtDateTime(e.startsAt)}
            </p>
            <p>{[where, e.chapterName].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
      </article>
    </Reveal>
  );
}

export default async function EventsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const phase = PHASE_TABS.some((t) => t.key === one(sp.phase))
    ? one(sp.phase)
    : "";
  const kind = EVENT_KINDS.some((k) => k.value === one(sp.kind))
    ? one(sp.kind)
    : "";

  const all = await listPublicEvents();

  let items = all.filter(
    (e) => (!phase || e.phase === phase) && (!kind || e.kind === kind),
  );

  // ongoing first, then upcoming (soonest first), then past (latest first)
  const rank = { ongoing: 0, upcoming: 1, past: 2 } as const;
  items = [...items].sort((a, b) => {
    if (a.phase !== b.phase) return rank[a.phase] - rank[b.phase];
    const diff =
      new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    return a.phase === "past" ? -diff : diff;
  });

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { phase, kind, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/events?${s}` : "/events";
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
            <p className="eyebrow text-brand">Events &amp; initiatives</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Where ideas meet action.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Events, workshops, campaigns and community initiatives run by our
              chapters. Join one, or see what we have already done.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="When"
            >
              {PHASE_TABS.map((t) => (
                <Link
                  key={t.label}
                  href={link({ phase: t.key })}
                  role="tab"
                  aria-selected={t.key === phase}
                  className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                    t.key === phase
                      ? "border-foreground bg-foreground text-white"
                      : "border-line bg-card hover:border-brand hover:text-brand"
                  }`}
                >
                  {t.label}
                </Link>
              ))}
            </div>

            <form method="get" action="/events" className="flex gap-2">
              {phase && <input type="hidden" name="phase" value={phase} />}
              <label htmlFor="kind" className="sr-only">
                Type
              </label>
              <select
                id="kind"
                name="kind"
                defaultValue={kind}
                className={control}
              >
                <option value="">All types</option>
                {EVENT_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Apply
              </button>
            </form>
          </div>

          {items.length === 0 ? (
            <div className="mt-8 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                {phase || kind
                  ? "Nothing matches these filters."
                  : "No events have been published yet."}
              </p>
              <p className="mt-2 text-muted">Please check back soon.</p>
            </div>
          ) : (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((e, i) => (
                <li key={e.slug}>
                  <Card e={e} index={i} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
