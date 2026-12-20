import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApplyForm from "@/components/forms/ApplyForm";
import { getChapterBySlug, getFormStatus, isFormType } from "@/lib/chapter";
import { inChapter } from "@/lib/chapter-links";
import { FORM_META } from "@/lib/validators";

type PageProps = { params: Promise<{ chapter: string; formType: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { chapter: slug, formType } = await params;
  if (!isFormType(formType)) return {};
  const chapter = await getChapterBySlug(slug);
  if (!chapter) return {};
  return { title: `${FORM_META[formType].title} | ${chapter.name}` };
}

export default async function ApplyPage({ params }: PageProps) {
  const { chapter: slug, formType } = await params;
  if (!isFormType(formType)) notFound();

  const chapter = await getChapterBySlug(slug);
  if (!chapter) notFound();

  const status = await getFormStatus(chapter.id, formType);
  const meta = FORM_META[formType];

  return (
    <section className="px-5 pb-8 pt-14 sm:px-8 lg:px-12 lg:pt-20">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">{chapter.name}</p>
        <h1 className="mt-4 font-heading text-[clamp(2.4rem,6vw,4.4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
          {meta.title}
        </h1>
        <p className="mt-4 text-lg text-muted">{meta.intro}</p>

        <div className="mt-10">
          {status.isOpen ? (
            <ApplyForm
              chapterSlug={chapter.slug}
              chapterName={chapter.name}
              formType={formType}
            />
          ) : (
            <div className="rounded-[2rem] border border-dashed border-line bg-card/70 px-6 py-14 text-center">
              <p className="font-heading text-2xl font-extrabold">
                {status.closedMessage}
              </p>
              <p className="mt-3 text-muted">
                This form is not accepting applications right now.
              </p>
              <Link
                href={inChapter(chapter.slug, "/")}
                className="mt-6 inline-block font-bold text-brand underline-offset-4 hover:underline"
              >
                Back to {chapter.name}
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
