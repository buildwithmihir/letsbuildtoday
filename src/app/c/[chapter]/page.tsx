import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ChapterHero from "@/components/home/ChapterHero";
import ChapterSections from "@/components/chapter/ChapterSections";
import Button from "@/components/ui/Button";
import {
  FORM_LABELS,
  getChapterBySlug,
  getFormStatus,
  mainSiteUrl,
  type Chapter,
  type FormType,
} from "@/lib/chapter";
import { inChapter } from "@/lib/chapter-links";
import { getChapterContent } from "@/lib/public-chapter";

type PageProps = { params: Promise<{ chapter: string }> };

// Volunteer, Campus Ambassador, Delegate
const FORM_ORDER: FormType[] = ["volunteer", "ambassador", "student"];

const FORM_DESCRIPTIONS: Record<FormType, string> = {
  student: "Join the platform, participate in activities and contribute ideas.",
  volunteer: "Contribute your time and skills to meaningful initiatives.",
  ambassador: "Represent Let’s Build Today at your educational institution.",
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { chapter: slug } = await params;
  const chapter = await getChapterBySlug(slug);
  if (!chapter) return {};
  return {
    title: chapter.name,
    description: chapter.description ?? undefined,
  };
}

function taglineLines(chapter: Chapter): string[] {
  if (chapter.tagline) {
    return chapter.tagline.split(/(?<=[.!?])\s+/).filter(Boolean);
  }
  const place = chapter.city || chapter.state || chapter.name;
  return ["Let’s build", place, "today."];
}

export default async function ChapterPage({ params }: PageProps) {
  const { chapter: slug } = await params;
  const chapter = await getChapterBySlug(slug);
  if (!chapter) notFound();

  const [statuses, content] = await Promise.all([
    Promise.all(
      FORM_ORDER.map(async (type) => ({
        type,
        ...(await getFormStatus(chapter.id, type)),
      })),
    ),
    getChapterContent(chapter.id),
  ]);

  // The hero button follows the main registration (the Delegate form)
  const student = statuses.find((s) => s.type === "student")!;
  const cta = student.isOpen
    ? {
        href: inChapter(chapter.slug, "/apply/student"),
        label: "Apply as Delegate",
      }
    : null;
  const closedNote = student.closedMessage.replace(/\.$/, "");

  return (
    <>
      <ChapterHero
        eyebrow={chapter.name}
        lines={taglineLines(chapter)}
        description={chapter.description}
        logoUrl={chapter.image_url}
        initials={chapter.name.trim().slice(0, 2).toUpperCase()}
        cta={cta}
        closedNote={closedNote}
      />

      <section className="px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px]">
          <p className="eyebrow text-brand">Take part</p>
          <h2 className="mt-4 max-w-2xl font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
            Ways to join {chapter.name}
          </h2>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {statuses.map((s) => (
              <div
                key={s.type}
                className="group flex flex-col rounded-[1.8rem] border border-line bg-card p-7 shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)] transition-transform duration-300 hover:-translate-y-1.5"
              >
                <span
                  className={`inline-flex w-fit rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                    s.isOpen
                      ? "bg-brand/15 text-brand-dark"
                      : "bg-foreground/10 text-foreground/70"
                  }`}
                >
                  {s.isOpen ? "Open" : "Closed"}
                </span>
                <h3 className="mt-5 font-heading text-2xl font-extrabold">
                  {FORM_LABELS[s.type]}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">
                  {FORM_DESCRIPTIONS[s.type]}
                </p>
                <div className="mt-auto pt-7">
                  {s.isOpen ? (
                    <Button
                      href={inChapter(chapter.slug, `/apply/${s.type}`)}
                      arrow
                    >
                      Apply now
                    </Button>
                  ) : (
                    <p className="text-sm font-semibold text-foreground/70">
                      {s.closedMessage}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ChapterSections
        content={content}
        mainUrl={mainSiteUrl()}
        chapterName={chapter.name}
      />
    </>
  );
}
