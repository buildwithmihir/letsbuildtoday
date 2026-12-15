import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import ShareButtons from "@/components/problems/ShareButtons";
import GalleryViewer from "@/components/gallery/GalleryViewer";
import { getGalleryItem } from "@/lib/public-gallery";
import { parseVideo } from "@/lib/gallery";

// always fresh: an admin can unpublish an entry at any moment
export const dynamic = "force-dynamic";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? getGalleryItem(slug) : null
);

const fmt = (d: string | null) =>
  d
    ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const g = await load(slug);
  if (!g) return {};
  const description =
    g.description || g.body.replace(/\s+/g, " ").trim().slice(0, 155) || undefined;
  const cover = g.images[0]?.url;
  return {
    title: g.title,
    description,
    openGraph: {
      title: g.title,
      description,
      type: "article",
      ...(cover ? { images: [{ url: cover }] } : {}),
    },
  };
}

export default async function GalleryEntryPage({ params }: Props) {
  const { slug } = await params;
  const g = await load(slug);
  if (!g) notFound(); // unknown, draft and archived entries all look the same

  const video = g.videoUrl ? parseVideo(g.videoUrl) : null;

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-4xl">
        <Link href="/gallery" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
          ← Gallery &amp; stories
        </Link>

        <Reveal y={20} className="mt-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-brand/15 px-3 py-1 font-bold text-brand-dark">{g.categoryName}</span>
            {g.occurredOn && (
              <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">{fmt(g.occurredOn)}</span>
            )}
            <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">{g.chapterName}</span>
          </div>
          <h1 className="mt-5 font-heading text-[clamp(2.2rem,5.4vw,4.2rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {g.title}
          </h1>
          {g.description && (
            <p className="mt-5 text-xl leading-relaxed text-muted">{g.description}</p>
          )}
          {g.event && (
            <p className="mt-5 text-sm">
              From the event{" "}
              <Link href={`/events/${g.event.slug}`} className="font-bold text-brand underline-offset-4 hover:underline">
                {g.event.title}
              </Link>
            </p>
          )}
        </Reveal>

        {video && (
          <Reveal className="mt-10">
            <div className="overflow-hidden rounded-[1.6rem] border border-line bg-foreground">
              <iframe
                src={video.embedUrl}
                title={`Video: ${g.title}`}
                loading="lazy"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full"
              />
            </div>
            <a
              href={video.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block text-sm font-bold text-brand underline-offset-4 hover:underline"
            >
              Watch on {video.provider === "youtube" ? "YouTube" : "Vimeo"} ↗
            </a>
          </Reveal>
        )}

        {g.images.length > 0 && (
          <Reveal className="mt-10">
            <GalleryViewer images={g.images} title={g.title} />
          </Reveal>
        )}

        {g.body && (
          <Reveal className="mt-12">
            <p className="whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">{g.body}</p>
          </Reveal>
        )}

        <Reveal className="mt-14">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">Share this</h2>
            <div className="mt-4">
              <ShareButtons url={`${MAIN}/gallery/${g.slug}`} title={g.title} />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}