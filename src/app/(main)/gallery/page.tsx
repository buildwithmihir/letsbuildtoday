import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { GALLERY_PAGE_SIZE, listGallery, type GalleryCard } from "@/lib/public-gallery";
import { TYPE_TABS } from "@/lib/gallery";

export const metadata: Metadata = {
  title: "Gallery & Stories",
  description:
    "Photographs, videos, stories and interviews from Let’s Build Today: field activities, community interactions and success stories.",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const fmt = (d: string | null) =>
  d
    ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

const control =
  "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15";

function Card({ g, index }: { g: GalleryCard; index: number }) {
  return (
    <Reveal delay={(index % 3) * 0.08} className="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border border-line bg-card shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5">
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#f6efe6] to-[#e8dccd]">
          {g.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={g.coverUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center px-6 text-center font-heading text-xl font-extrabold text-foreground/30">
              {g.categoryName}
            </span>
          )}
          <div className="absolute left-3 top-3 flex gap-2">
            {g.hasVideo && (
              <span className="rounded-full bg-foreground/85 px-3 py-1 text-xs font-bold text-white">▶ Video</span>
            )}
            {g.imageCount > 0 && (
              <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold">
                {g.imageCount} {g.imageCount === 1 ? "photo" : "photos"}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-6">
          <span className="w-fit rounded-full bg-brand/15 px-3 py-1 text-xs font-bold text-brand-dark">
            {g.categoryName}
          </span>
          <h2 className="mt-3 font-heading text-xl font-extrabold leading-snug">
            <Link href={`/gallery/${g.slug}`} className="after:absolute after:inset-0 after:rounded-[1.6rem]">
              {g.title}
            </Link>
          </h2>
          {g.description && (
            <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{g.description}</p>
          )}
          <p className="mt-auto pt-5 text-sm text-muted">
            {[fmt(g.occurredOn), g.chapterName].filter(Boolean).join(" · ")}
          </p>
        </div>
      </article>
    </Reveal>
  );
}

export default async function GalleryPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const type = TYPE_TABS.some((t) => t.key === one(sp.type)) ? one(sp.type) : "";
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const { items, total } = await listGallery({ type, q, page });
  const totalPages = Math.max(1, Math.ceil(total / GALLERY_PAGE_SIZE));
  const from = (page - 1) * GALLERY_PAGE_SIZE;

  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { q, type, page: String(page), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/gallery?${s}` : "/gallery";
  };

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90" />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Gallery &amp; stories</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              See it. Hear it. Feel it.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Photographs, videos, stories and interviews from the field, from
              our events and from the communities we work with.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Type">
            {TYPE_TABS.map((t) => (
              <Link
                key={t.label}
                href={link({ type: t.key, page: "" })}
                role="tab"
                aria-selected={t.key === type}
                className={`rounded-full border px-4 py-2 text-sm font-bold transition-colors ${
                  t.key === type
                    ? "border-foreground bg-foreground text-white"
                    : "border-line bg-card hover:border-brand hover:text-brand"
                }`}
              >
                {t.label}
              </Link>
            ))}
          </div>

          <form method="get" action="/gallery" className="mt-5 flex flex-wrap gap-3">
            {type && <input type="hidden" name="type" value={type} />}
            <div className="min-w-[220px] flex-1">
              <label htmlFor="q" className="sr-only">Search</label>
              <input id="q" name="q" defaultValue={q} placeholder="Search the gallery" className={control} />
            </div>
            <button type="submit" className="rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark">
              Search
            </button>
            {q && (
              <Link href={link({ q: "", page: "" })} className="rounded-xl border border-line px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand">
                Clear
              </Link>
            )}
          </form>

          <p className="mt-6 text-sm font-semibold text-muted" aria-live="polite">
            {total === 0 ? "Nothing found" : `Showing ${from + 1}–${Math.min(from + GALLERY_PAGE_SIZE, total)} of ${total}`}
          </p>

          {items.length === 0 ? (
            <div className="mt-6 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                {q || type ? "Nothing matches these filters." : "The gallery will fill up soon."}
              </p>
              <p className="mt-2 text-muted">
                {q || type ? "Try another type or clear the search." : "Please check back soon."}
              </p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((g, i) => (
                <li key={g.slug}>
                  <Card g={g} index={i} />
                </li>
              ))}
            </ul>
          )}

          {totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-between" aria-label="Pagination">
              {page > 1 ? (
                <Link href={link({ page: String(page - 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                  ← Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm font-semibold text-muted">Page {page} of {totalPages}</span>
              {page < totalPages ? (
                <Link href={link({ page: String(page + 1) })} className="rounded-full border border-line bg-card px-5 py-2 text-sm font-bold hover:border-brand hover:text-brand">
                  Next →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}