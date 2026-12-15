import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import ShareButtons from "@/components/problems/ShareButtons";
import { getPublicIdea } from "@/lib/public-ideas";
import { IDEA_STAGE_LABEL } from "@/lib/ideas";

// always fresh: the stage and updates change
export const dynamic = "force-dynamic";

const CODE = /^IDEA-[A-Z0-9]{8}$/;
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

const STEPS = ["under_consideration", "being_implemented", "implemented"] as const;

type Props = { params: Promise<{ code: string }> };

const load = cache(async (code: string) => {
  const c = code.toUpperCase();
  return CODE.test(c) ? getPublicIdea(c) : null;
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
  const i = await load(code);
  if (!i) return {};
  const text = i.proposedSolution.replace(/\s+/g, " ").trim();
  const description = text.length > 155 ? `${text.slice(0, 155).replace(/\s+\S*$/, "")}…` : text;
  return { title: i.title, description, openGraph: { title: i.title, description, type: "article" } };
}

function Block({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <Reveal className="mt-10">
      <h2 className="font-heading text-2xl font-extrabold">{title}</h2>
      <p className="mt-4 whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">{text}</p>
    </Reveal>
  );
}

export default async function IdeaPage({ params }: Props) {
  const { code } = await params;
  const i = await load(code);
  if (!i) notFound(); // unknown, unpublished and unapproved ideas all look the same

  const current = Math.max(0, STEPS.indexOf(i.stage as never));

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-4xl">
        <Link href="/ideas" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
          ← All ideas
        </Link>

        <Reveal y={20} className="mt-6">
          <p className="font-mono text-sm font-bold text-brand">{i.code}</p>
          <h1 className="mt-3 font-heading text-[clamp(2.2rem,5.4vw,4.2rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {i.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            {i.categoryName && (
              <span className="rounded-full bg-brand/15 px-3 py-1 font-bold text-brand-dark">
                {i.categoryName}
              </span>
            )}
            <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">
              Shared {fmt(i.createdAt)}
            </span>
            {i.by && (
              <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">By {i.by}</span>
            )}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-10">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <p className="eyebrow text-brand">Status</p>
            <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Status">
              {STEPS.map((s, idx) => {
                const done = idx < current || (idx === current && s === "implemented");
                const active = idx === current && s !== "implemented";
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
                      {done ? "✓" : idx + 1}
                    </span>
                    <p className={`mt-2 text-xs font-bold ${done || active ? "text-foreground" : "text-foreground/40"}`}>
                      {IDEA_STAGE_LABEL[s]}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </Reveal>

        {i.problem && (
          <Reveal className="mt-8">
            <Link
              href={`/problems/${i.problem.code}`}
              className="block rounded-2xl border border-line bg-card px-5 py-4 transition-colors hover:border-brand"
            >
              <span className="eyebrow text-brand">Responds to this problem</span>
              <span className="mt-1 block font-heading text-lg font-extrabold">{i.problem.title}</span>
            </Link>
          </Reveal>
        )}

        <Block title="The idea" text={i.explanation} />
        <Block title="Proposed solution" text={i.proposedSolution} />
        <Block title="Expected impact" text={i.expectedImpact} />
        <Block title="What it needs" text={i.resources} />

        {i.updates.length > 0 && (
          <Reveal className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold">Implementation updates</h2>
            <ul className="mt-5 space-y-5 border-l-2 border-line pl-6">
              {[...i.updates].reverse().map((u, idx) => (
                <li key={`${u.at}-${idx}`} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.92rem] top-1.5 h-3.5 w-3.5 rounded-full bg-brand" />
                  <p className="text-sm font-bold">
                    {IDEA_STAGE_LABEL[u.stage] ?? u.stage}
                    <span className="ml-2 font-semibold text-muted">{fmt(u.at)}</span>
                  </p>
                  {u.note && (
                    <p className="mt-1 text-[16px] leading-relaxed text-foreground/85">{u.note}</p>
                  )}
                </li>
              ))}
            </ul>
          </Reveal>
        )}

        <Reveal className="mt-14">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">Share this idea</h2>
            <div className="mt-4">
              <ShareButtons url={`${MAIN}/ideas/${i.code}`} title={i.title} />
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-10 flex flex-wrap gap-3">
          <Button href="/submit-idea" arrow>Share your own idea</Button>
          <Button href="/ideas" variant="outline">More ideas</Button>
        </Reveal>
      </div>
    </section>
  );
}