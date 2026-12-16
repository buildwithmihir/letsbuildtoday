import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import { listGallery } from "@/lib/public-gallery";

// The latest photos and stories. Hidden when the gallery is empty.
export default async function GalleryStrip() {
  let shown: Awaited<ReturnType<typeof listGallery>>["items"] = [];
  try {
    const { items } = await listGallery({ type: "", q: "", page: 1 });
    shown = items.filter((g) => g.coverUrl).slice(0, 5);
  } catch (e) {
    console.error("gallery strip failed:", e);
  }
  if (shown.length === 0) return null;

  return (
    // z-30: sits above the ribbon
    <section className="relative z-30 px-5 pb-24 sm:px-8 lg:px-12 lg:pb-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal>
          <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow text-brand">Gallery &amp; stories</p>
              <h2 className="mt-3 font-heading text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[1] tracking-[-0.04em]">
                See it. Hear it. Feel it.
              </h2>
            </div>
            <Button href="/gallery" variant="outline" arrow>
              Open the gallery
            </Button>
          </div>
        </Reveal>

        <ul className="grid auto-rows-[14rem] grid-cols-2 gap-4 lg:grid-cols-4">
          {shown.map((g, i) => (
            <li key={g.slug} className={i === 0 ? "col-span-2 row-span-2" : ""}>
              <Reveal delay={(i % 4) * 0.06} y={24} className="h-full">
                <article className="group relative h-full overflow-hidden rounded-[1.6rem] border border-line bg-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.coverUrl as string}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-foreground/85 via-foreground/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur">
                      {g.hasVideo ? "▶ " : ""}
                      {g.categoryName}
                    </span>
                    <h3 className="mt-2 font-heading text-lg font-extrabold leading-snug">
                      <Link
                        href={`/gallery/${g.slug}`}
                        className="after:absolute after:inset-0 after:rounded-[1.6rem]"
                      >
                        {g.title}
                      </Link>
                    </h3>
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}