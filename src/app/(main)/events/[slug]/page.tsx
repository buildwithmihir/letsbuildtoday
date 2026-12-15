import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import ShareButtons from "@/components/problems/ShareButtons";
import EventRegisterForm from "@/components/forms/EventRegisterForm";
import { getPublicEvent } from "@/lib/public-events";
import { registrationState } from "@/lib/event-reg";
import { getGalleryForEvent } from "@/lib/public-gallery";
import {
  KIND_LABEL,
  PHASE_LABEL,
  eventPhase,
  fmtDate,
  fmtDateTime,
} from "@/lib/events";

// always fresh: registration opens and closes, and seats fill up
export const dynamic = "force-dynamic";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? getPublicEvent(slug) : null
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const e = await load(slug);
  if (!e) return {};
  return {
    title: e.title,
    description: e.summary,
    openGraph: {
      title: e.title,
      description: e.summary,
      type: "article",
      ...(e.posterUrl ? { images: [{ url: e.posterUrl }] } : {}),
    },
  };
}

const PHASE_STYLE = {
  upcoming: "bg-sky-100 text-sky-800",
  ongoing: "bg-brand/15 text-brand-dark",
  past: "bg-foreground/10 text-foreground/70",
} as const;

// "20261225T043000Z" style times for the calendar link
const calTime = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

export default async function EventPage({ params }: Props) {
  const { slug } = await params;
  const e = await load(slug);
  if (!e) notFound(); // unknown, draft and archived events all look the same

  const phase = eventPhase(e.startsAt, e.endsAt, e.kind);
  const reg = registrationState(
    {
      registrationEnabled: e.registrationEnabled,
      registrationOpen: e.registrationOpen,
      deadline: e.deadline,
      capacity: e.capacity,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      kind: e.kind,
    },
    e.registered
  );

  const where = [e.venue, e.city, e.state].filter(Boolean).join(", ");
    const gallery = await getGalleryForEvent(e.id);
  const url = `${MAIN}/events/${e.slug}`;

  const agenda = e.agenda
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(" | ");
      return i === -1 ? { time: "", text: l } : { time: l.slice(0, i), text: l.slice(i + 3) };
    });

  const start = new Date(e.startsAt);
  const end = e.endsAt ? new Date(e.endsAt) : new Date(start.getTime() + 2 * 3600000);
  const calendar =
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: e.title,
      dates: `${calTime(start)}/${calTime(end)}`,
      details: `${e.summary}\n\n${url}`,
      location: where,
    }).toString();

  // helps Google show the event in search results
  const structured = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: e.summary,
    startDate: e.startsAt,
    ...(e.endsAt ? { endDate: e.endsAt } : {}),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(where
      ? { location: { "@type": "Place", name: e.venue || e.city || where, address: where } }
      : {}),
    ...(e.posterUrl ? { image: [e.posterUrl] } : {}),
    organizer: { "@type": "Organization", name: `Let’s Build Today, ${e.chapterName}`, url: MAIN },
    url,
  };

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }}
      />
      <div className="mx-auto max-w-5xl">
        <Link href="/events" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
          ← All events
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal y={20}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-brand/15 px-3 py-1 font-bold text-brand-dark">
                {KIND_LABEL[e.kind] ?? e.kind}
              </span>
              <span className={`rounded-full px-3 py-1 font-bold ${PHASE_STYLE[phase]}`}>
                {PHASE_LABEL[phase]}
              </span>
              <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">{e.chapterName}</span>
            </div>
            <h1 className="mt-5 font-heading text-[clamp(2.2rem,5.4vw,4.2rem)] font-extrabold leading-[1] tracking-[-0.04em]">
              {e.title}
            </h1>
            <p className="mt-5 text-xl leading-relaxed text-muted">{e.summary}</p>

            <dl className="mt-8 space-y-4 rounded-[1.6rem] border border-line bg-card p-6">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-muted">When</dt>
                <dd className="mt-1 text-lg font-bold">
                  {fmtDateTime(e.startsAt)}
                  {e.endsAt && <span className="font-semibold text-muted"> to {fmtDateTime(e.endsAt)}</span>}
                </dd>
              </div>
              {where && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted">Where</dt>
                  <dd className="mt-1 text-lg font-bold">{where}</dd>
                </div>
              )}
              {e.deadline && reg.enabled && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted">Register by</dt>
                  <dd className="mt-1 text-lg font-bold">{fmtDate(e.deadline)}</dd>
                </div>
              )}
              <a
                href={calendar}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block rounded-full border border-line px-5 py-2 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
              >
                Add to Google Calendar ↗
              </a>
            </dl>
          </Reveal>

          <Reveal y={20} delay={0.1}>
            <div className="overflow-hidden rounded-[1.8rem] border border-line bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
              {e.posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.posterUrl} alt={`Poster of ${e.title}`} className="h-auto w-full object-cover" />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center font-heading text-3xl font-extrabold text-foreground/25">
                  {KIND_LABEL[e.kind] ?? "Event"}
                </div>
              )}
            </div>
          </Reveal>
        </div>

        {e.description && (
          <Reveal className="mt-14">
            <h2 className="font-heading text-2xl font-extrabold">About this {KIND_LABEL[e.kind]?.toLowerCase() ?? "event"}</h2>
            <p className="mt-4 whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">{e.description}</p>
          </Reveal>
        )}

        {agenda.length > 0 && (
          <Reveal className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold">Agenda</h2>
            <ol className="mt-5 divide-y divide-line rounded-[1.4rem] border border-line bg-card">
              {agenda.map((a, i) => (
                <li key={i} className="flex gap-5 px-5 py-4">
                  {a.time && <span className="w-28 shrink-0 text-sm font-extrabold text-brand">{a.time}</span>}
                  <span className="text-[16px] font-semibold">{a.text}</span>
                </li>
              ))}
            </ol>
          </Reveal>
        )}

        {e.eligibility && (
          <Reveal className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold">Who can take part</h2>
            <p className="mt-4 whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">{e.eligibility}</p>
          </Reveal>
        )}
        {gallery.length > 0 && (
          <Reveal className="mt-14">
            <h2 className="font-heading text-2xl font-extrabold">Photos and stories</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={`/gallery/${g.slug}`}
                    className="group block overflow-hidden rounded-2xl border border-line bg-card"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
                      {g.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={g.coverUrl}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <p className="px-4 py-3 font-bold">{g.title}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
        {/* Registration */}
        {reg.enabled && (
          <Reveal className="mt-14">
            <h2 className="font-heading text-2xl font-extrabold">Registration</h2>
            <div className="mt-5">
              {reg.open ? (
                <>
                  {e.capacity !== null && (
                    <p className="mb-4 text-sm font-semibold text-muted">
                      {Math.max(0, e.capacity - e.registered)} of {e.capacity} places left
                    </p>
                  )}
                  <EventRegisterForm slug={e.slug} title={e.title} />
                </>
              ) : (
                <p className="rounded-[1.6rem] border border-dashed border-line bg-card/70 px-6 py-10 text-center text-lg font-bold">
                  {reg.reason}
                </p>
              )}
            </div>
          </Reveal>
        )}

        {(e.contactEmail || e.contactPhone) && (
          <Reveal className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold">Contact</h2>
            <ul className="mt-4 space-y-1 text-lg font-semibold">
              {e.contactEmail && (
                <li>
                  <a href={`mailto:${e.contactEmail}`} className="text-brand underline-offset-4 hover:underline">
                    {e.contactEmail}
                  </a>
                </li>
              )}
              {e.contactPhone && (
                <li>
                  <a href={`tel:${e.contactPhone.replace(/[\s-]/g, "")}`} className="text-brand underline-offset-4 hover:underline">
                    {e.contactPhone}
                  </a>
                </li>
              )}
            </ul>
          </Reveal>
        )}

        {e.updates.length > 0 && (
          <Reveal className="mt-14">
            <h2 className="font-heading text-2xl font-extrabold">Updates</h2>
            <ul className="mt-5 space-y-5 border-l-2 border-line pl-6">
              {e.updates.map((u, i) => (
                <li key={i} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.92rem] top-1.5 h-3.5 w-3.5 rounded-full bg-brand" />
                  <p className="text-sm font-bold text-muted">{fmtDate(u.at)}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[16px] leading-relaxed text-foreground/85">{u.note}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        )}

        <Reveal className="mt-14">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">Share this event</h2>
            <div className="mt-4">
              <ShareButtons url={url} title={e.title} />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}