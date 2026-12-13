import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import { createClient } from "@/lib/supabase/server";
import { FORM_LABELS, chapterUrl, getActiveChapters, type FormType } from "@/lib/chapter";

export const metadata: Metadata = {
  title: "Get Involved",
  description:
    "Become a volunteer, a Campus Ambassador or register as a student with your nearest Let’s Build Today chapter.",
};

const WAYS: { type: FormType; text: string }[] = [
  {
    type: "volunteer",
    text: "Contribute your time and skills to meaningful initiatives.",
  },
  {
    type: "ambassador",
    text: "Represent Let’s Build Today at your educational institution.",
  },
  {
    type: "student",
    text: "Join the platform, participate in activities and contribute ideas.",
  },
];

const ORDER: FormType[] = ["student", "volunteer", "ambassador"];

export default async function GetInvolvedPage() {
  const all = await getActiveChapters();
  const chapters = all.filter((c) => c.level !== "national");

  // the open / closed state of every form (public information)
  const supabase = await createClient();
  const { data: configs } = chapters.length
    ? await supabase
        .from("forms_config")
        .select("chapter_id, form_type, is_open, closed_message")
        .in(
          "chapter_id",
          chapters.map((c) => c.id)
        )
    : { data: [] };

  const statusOf = (chapterId: string, type: FormType) => {
    const cfg = (configs ?? []).find(
      (x) => x.chapter_id === chapterId && x.form_type === type
    );
    return {
      isOpen: cfg?.is_open ?? false,
      message: cfg?.closed_message ?? "Registrations are currently closed.",
    };
  };

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-12 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
        />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Get involved</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7.4vw,6.4rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Your move starts here.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-8 max-w-2xl text-xl leading-relaxed text-muted sm:text-[1.4rem]">
              There are three ways to take part. Pick a chapter below and apply
              to the one that fits you.
            </p>
          </Reveal>
        </div>
      </section>

      {/* The three ways */}
      <section className="px-5 py-12 sm:px-8 lg:px-12">
        <div className="mx-auto grid max-w-[1400px] gap-5 md:grid-cols-3">
          {WAYS.map((w, i) => (
            <Reveal key={w.type} delay={i * 0.1} className="h-full">
              <div className="h-full rounded-[1.8rem] bg-foreground p-8 text-white">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand font-heading text-lg font-extrabold">
                  {i + 1}
                </span>
                <h2 className="mt-6 font-heading text-2xl font-extrabold">
                  {FORM_LABELS[w.type]}
                </h2>
                <p className="mt-3 leading-relaxed text-white/75">{w.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Choose a chapter */}
      <section className="px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1400px]">
          <Reveal>
            <p className="eyebrow text-brand">Choose your chapter</p>
            <h2 className="mt-4 max-w-2xl font-heading text-[clamp(2.2rem,5vw,4rem)] font-extrabold leading-[0.98] tracking-[-0.04em]">
              Apply with the chapter closest to you
            </h2>
          </Reveal>

          {chapters.length === 0 ? (
            <div className="mt-12 rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                Chapters will appear here soon.
              </p>
              <p className="mt-2 text-muted">
                Applications open once a chapter is officially approved.
              </p>
            </div>
          ) : (
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {chapters.map((chapter, i) => {
                const place =
                  [chapter.city, chapter.state].filter(Boolean).join(", ") || "India";
                const base = chapterUrl(chapter);
                return (
                  <Reveal key={chapter.id} delay={(i % 2) * 0.1} className="h-full">
                    <div className="h-full rounded-[1.8rem] border border-line bg-card p-7 shadow-[0_30px_60px_-45px_rgba(15,56,58,0.4)] sm:p-9">
                      <h3 className="font-heading text-3xl font-extrabold">
                        {chapter.name}
                      </h3>
                      <p className="mt-1 text-sm font-bold text-brand">{place}</p>

                      <ul className="mt-7 divide-y divide-line">
                        {ORDER.map((type) => {
                          const s = statusOf(chapter.id, type);
                          return (
                            <li
                              key={type}
                              className="flex flex-wrap items-center justify-between gap-3 py-4"
                            >
                              <div>
                                <p className="font-bold">{FORM_LABELS[type]}</p>
                                {!s.isOpen && (
                                  <p className="mt-0.5 text-sm text-muted">{s.message}</p>
                                )}
                              </div>
                              {s.isOpen ? (
                                <a
                                  href={`${base}/apply/${type}`}
                                  className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
                                >
                                  Apply now
                                </a>
                              ) : (
                                <span className="rounded-full bg-foreground/10 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-foreground/60">
                                  Closed
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>

                      <a
                        href={base}
                        className="mt-6 inline-block text-sm font-bold text-brand underline-offset-4 hover:underline"
                      >
                        Visit the {chapter.name} site →
                      </a>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}