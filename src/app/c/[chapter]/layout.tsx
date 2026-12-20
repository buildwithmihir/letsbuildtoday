import Link from "next/link";
import { notFound } from "next/navigation";
import SmoothScroll from "@/components/layout/SmoothScroll";
import { Logo } from "@/components/layout/Navbar";
import { getChapterBySlug, mainSiteUrl } from "@/lib/chapter";
import { PUBLIC_CHAPTER_SLUGS, inChapter } from "@/lib/chapter-links";

export default async function ChapterLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ chapter: string }>;
}) {
  const { chapter: slug } = await params;

  // chapters that are not public yet (for example Patna) show a 404
  if (!PUBLIC_CHAPTER_SLUGS.includes(slug)) notFound();

  const chapter = await getChapterBySlug(slug);
  if (!chapter) notFound();

  const main = mainSiteUrl();
  const home = inChapter(chapter.slug, "/");

  return (
    <SmoothScroll>
      <header className="sticky top-0 z-50 border-b border-line bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 py-3 sm:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <Link href={home} aria-label={`${chapter.name} home`}>
              <Logo />
            </Link>
            <span className="hidden rounded-full bg-brand px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-white sm:inline-flex">
              {chapter.name}
            </span>
          </div>

          <nav className="flex items-center gap-6" aria-label="Chapter">
            <Link
              href={home}
              className="hidden text-[15px] font-bold text-foreground/75 transition-colors hover:text-brand sm:block"
            >
              Home
            </Link>
            <a
              href={main}
              className="text-[15px] font-bold text-foreground/75 transition-colors hover:text-brand"
            >
              Main site ↗
            </a>
          </nav>
        </div>
      </header>

      <main>{children}</main>

      <footer className="mt-24 bg-foreground text-white">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-start md:justify-between lg:px-12">
          <div>
            <Logo light />
            <p className="mt-4 text-sm text-white/60">
              {chapter.name} · part of Let&rsquo;s Build Today
            </p>
          </div>

          <ul className="space-y-3 text-[15px] font-semibold">
            <li>
              <a
                href={main}
                className="text-white/80 transition-colors hover:text-brand"
              >
                Visit the main site ↗
              </a>
            </li>
            <li>
              <a
                href={`${main}/legal/privacy`}
                className="text-white/80 transition-colors hover:text-brand"
              >
                Privacy Policy
              </a>
            </li>
            <li>
              <a
                href={`${main}/legal/terms`}
                className="text-white/80 transition-colors hover:text-brand"
              >
                Terms &amp; Conditions
              </a>
            </li>
          </ul>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-[1400px] px-5 py-5 text-sm text-white/50 sm:px-8 lg:px-12">
            © {new Date().getFullYear()} Let&rsquo;s Build Today. All rights
            reserved.
          </p>
        </div>
      </footer>
    </SmoothScroll>
  );
}
