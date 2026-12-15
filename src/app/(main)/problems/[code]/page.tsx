import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ShareButtons from "@/components/problems/ShareButtons";
import { getPublicProblem } from "@/lib/public-problems";
import { getIdeasForProblem } from "@/lib/public-ideas";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";
import { PROBLEM_STATUS_LABEL } from "@/lib/problems";

// always fresh: the status changes, and photo links expire after an hour
export const dynamic = "force-dynamic";

const CODE = /^PRB-[A-Z0-9]{8}$/;
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const STEPS = ["reported", "assigned", "in_progress", "resolved"] as const;

type Props = { params: Promise<{ code: string }> };

// one database call, even though both the metadata and the page need it
const load = cache(async (code: string) => {
  const c = code.toUpperCase();
  return CODE.test(c) ? getPublicProblem(c) : null;
});

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const p = await load(code);
  if (!p) return {};
  const text = p.description.replace(/\s+/g, " ").trim();
  const description = text.length > 155 ? `${text.slice(0, 155).replace(/\s+\S*$/, "")}…` : text;
  return {
    title: p.title,
    description,
    openGraph: { title: p.title, description, type: "article" },
  };
}

export default async function ProblemPage({ params }: Props) {
  const { code } = await params;
  const p = await load(code);
  if (!p) notFound(); // unknown, unpublished and unverified problems all look the same

  const closed = p.progress === "closed";
  const current = closed ? STEPS.length : Math.max(0, STEPS.indexOf(p.progress as never));
  const place = [p.locality, p.district, p.state].filter(Boolean).join(", ");
  const ideas = await getIdeasForProblem(p.code);
  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/problems"
          className="text-sm font-bold text-brand underline-offset-4 hover:underline"
        >
          ← All problems
        </Link>

        <Reveal y={20} className="mt-6">
          <p className="font-mono text-sm font-bold text-brand">{p.code}</p>
          <h1 className="mt-3 font-heading text-[clamp(2.2rem,5.4vw,4.2rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {p.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            {p.categoryName && (
              <span className="rounded-full bg-brand/15 px-3 py-1 font-bold text-brand-dark">
                {p.categoryName}
              </span>
            )}
            <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">
              {place}
            </span>
            <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">
              Reported {fmt(p.createdAt)}
            </span>
          </div>
        </Reveal>

        {/* Progress */}
        <Reveal delay={0.1} className="mt-10">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <p className="eyebrow text-brand">Progress</p>
            <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Progress">
              {STEPS.map((s, i) => {
                const done = i < current || (i === current && s === "resolved");
                const active = i === current && !closed;
                return (
                  <li key={s} className="text-center">
                    <span
                      className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-extrabold ${
                        done
                          ? "border-brand bg-brand text-white"
                          : active
                            ? "border-brand bg-white text-brand"
                            : "border-line bg-white text-foreground/35"
                      }`}
                      aria-current={active ? "step" : undefined}
                    >
                      {done ? "✓" : i + 1}
                    </span>
                    <p
                      className={`mt-2 text-xs font-bold ${
                        done || active ? "text-foreground" : "text-foreground/40"
                      }`}
                    >
                      {PROBLEM_STATUS_LABEL[s]}
                    </p>
                  </li>
                );
              })}
            </ol>
            {closed && (
              <p className="mt-4 text-center text-sm font-bold text-muted">
                This report is now closed.
              </p>
            )}
          </div>
        </Reveal>

        {/* Description */}
        <Reveal delay={0.1} className="mt-10">
          <h2 className="font-heading text-2xl font-extrabold">About this problem</h2>
          <p className="mt-4 whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">
            {p.description}
          </p>
        </Reveal>

        {/* Photos and documents (only files an admin made public) */}
        {p.images.length > 0 && (
          <Reveal className="mt-10">
            <h2 className="font-heading text-2xl font-extrabold">Photos</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.images.map((img, i) => (
                <li key={img.url}>
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-2xl border border-line"
                    aria-label={`Open photo ${i + 1} in a new tab`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={`Photo ${i + 1} showing the problem`}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        )}

        {p.documents.length > 0 && (
          <Reveal className="mt-8">
            <h2 className="font-heading text-2xl font-extrabold">Documents</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {p.documents.map((d, i) => (
                <li key={d.url}>
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block rounded-full border border-line bg-card px-5 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand"
                  >
                    Supporting document {p.documents.length > 1 ? i + 1 : ""} (PDF)
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        )}

        {/* Updates from the team */}
        {p.updates.length > 0 && (
          <Reveal className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold">Progress updates</h2>
            <ul className="mt-5 space-y-5 border-l-2 border-line pl-6">
              {[...p.updates].reverse().map((u, i) => (
                <li key={`${u.at}-${i}`} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[1.92rem] top-1.5 h-3.5 w-3.5 rounded-full bg-brand"
                  />
                  <p className="text-sm font-bold">
                    {PROBLEM_STATUS_LABEL[u.progress] ?? u.progress}
                    <span className="ml-2 font-semibold text-muted">{fmt(u.at)}</span>
                  </p>
                  {u.note && (
                    <p className="mt-1 text-[16px] leading-relaxed text-foreground/85">
                      {u.note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Reveal>
        )}
        {/* Ideas for this problem */}
        <Reveal className="mt-12">
          <h2 className="font-heading text-2xl font-extrabold">Ideas and solutions</h2>
          {ideas.length === 0 ? (
            <p className="mt-3 text-muted">
              No ideas have been shared for this problem yet. Be the first.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {ideas.map((idea) => (
                <li key={idea.code}>
                  <Link
                    href={`/ideas/${idea.code}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-brand"
                  >
                    <span className="font-bold">{idea.title}</span>
                    <span className="rounded-full bg-foreground/10 px-3 py-1 text-xs font-bold">
                      {IDEA_STAGE_LABEL[idea.stage] ?? idea.stage}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Reveal>


        {/* Share */}
        <Reveal className="mt-14">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">Share this problem</h2>
            <p className="mt-1 text-sm text-muted">
              The more people see it, the sooner it gets solved.
            </p>
            <div className="mt-4">
              <ShareButtons url={`${MAIN}/problems/${p.code}`} title={p.title} />
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-10 flex flex-wrap gap-3">
          <Button href="/submit-problem" arrow>
            Report another problem
          </Button>
        <Button href={`/submit-idea?problem=${p.code}`} arrow>
            Suggest a Solution
          </Button>
          <Button href="/submit-problem" variant="outline">
            Report another problem
          </Button>
          <Button href="/problems" variant="outline">
            Explore more problems
          </Button>
        </Reveal>
      </div>
    </section>
  );
}