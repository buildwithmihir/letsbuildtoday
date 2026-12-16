import Reveal from "@/components/ui/Reveal";
import type { ChapterContent } from "@/lib/public-chapter";
import { KIND_LABEL, PHASE_LABEL, fmtDate, fmtDateTime } from "@/lib/events";
import { CATEGORY_LABEL } from "@/lib/impact";

const PHASE_STYLE: Record<string, string> = {
  upcoming: "bg-sky-100 text-sky-800",
  ongoing: "bg-brand/15 text-brand-dark",
  past: "bg-foreground/10 text-foreground/70",
};

const section = "px-5 pt-24 sm:px-8 lg:px-12";
const inner = "mx-auto max-w-[1400px]";

function Head({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <Reveal>
      <p className="eyebrow text-brand">{eyebrow}</p>
      <h2 className="mt-4 max-w-2xl font-heading text-[clamp(2rem,4.6vw,3.6rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
        {title}
      </h2>
    </Reveal>
  );
}

// The detail pages live on the main site, so every link here is absolute
// (a relative link on a chapter subdomain would not find them).
export default function ChapterSections({
  content,
  mainUrl,
  chapterName,
}: {
  content: ChapterContent;
  mainUrl: string;
  chapterName: string;
}) {
  const { events, updates, people } = content;

  return (
    <>
      {events.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head eyebrow="Events & initiatives" title={`What ${chapterName} is doing`} />
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {events.map((e, i) => {
                const where = [e.venue, e.city].filter(Boolean).join(", ");
                return (
                  <li key={e.slug}>
                    <Reveal delay={i * 0.08} className="h-full">
                      <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-line bg-card shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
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
                          <span
                            className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${PHASE_STYLE[e.phase]}`}
                          >
                            {PHASE_LABEL[e.phase]}
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-6">
                          <h3 className="font-heading text-xl font-extrabold leading-snug">
                            <a
                              href={`${mainUrl}/events/${e.slug}`}
                              className="after:absolute after:inset-0 after:rounded-[1.6rem]"
                            >
                              {e.title}
                            </a>
                          </h3>
                          <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">
                            {e.summary}
                          </p>
                          <div className="mt-auto pt-5 text-sm text-muted">
                            <p className="font-semibold text-foreground">{fmtDateTime(e.startsAt)}</p>
                            {where && <p>{where}</p>}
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

      {updates.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head eyebrow="Latest updates" title="News from the chapter" />
            <ul className="mt-10 divide-y divide-line border-y border-line">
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
                          <a
                            href={`${mainUrl}/updates/${u.slug}`}
                            className="after:absolute after:inset-0"
                          >
                            {u.title}
                          </a>
                        </h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-muted">{u.excerpt}</p>
                      </div>
                      <p className="text-sm font-semibold text-muted">{fmtDate(u.publishAt)}</p>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {people.length > 0 && (
        <section className={section}>
          <div className={inner}>
            <Head eyebrow="The team" title="The people behind this chapter" />
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {people.map((p, i) => (
                <li key={p.id}>
                  <Reveal delay={(i % 4) * 0.08} className="h-full">
                    <div className="h-full rounded-[1.6rem] border border-line bg-card p-3">
                      <div className="relative aspect-[4/5] overflow-hidden rounded-[1.2rem] bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
                        {p.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.photoUrl}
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
                      </div>
                    </div>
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