import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Reveal from "@/components/ui/Reveal";
import ShareButtons from "@/components/problems/ShareButtons";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/impact";

// always fresh: a scheduled announcement becomes visible when its time comes
export const dynamic = "force-dynamic";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
const MAIN = `${ROOT.startsWith("localhost") ? "http" : "https"}://${ROOT}`;

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select("slug, title, body, category, is_important, publish_at, chapters(name)")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("publish_at", new Date().toISOString())
    .maybeSingle();
  return data;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await load(slug);
  if (!a) return {};
  const text = a.body.replace(/\s+/g, " ").trim();
  const description = text.length > 155 ? `${text.slice(0, 155).replace(/\s+\S*$/, "")}…` : text;
  return { title: a.title, description, openGraph: { title: a.title, description, type: "article" } };
}

export default async function UpdatePage({ params }: Props) {
  const { slug } = await params;
  const a = await load(slug);
  if (!a) notFound(); // unknown, draft, archived and not-yet-due all look the same

  const ch = Array.isArray(a.chapters) ? a.chapters[0] : a.chapters;
  const date = new Date(a.publish_at).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-3xl">
        <Link href="/updates" className="text-sm font-bold text-brand underline-offset-4 hover:underline">
          ← All updates
        </Link>

        <Reveal y={20} className="mt-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-brand/15 px-3 py-1 font-bold text-brand-dark">{CATEGORY_LABEL[a.category] ?? a.category}</span>
            {a.is_important && <span className="rounded-full bg-red-100 px-3 py-1 font-bold text-red-700">Important</span>}
            <span className="rounded-full bg-foreground/10 px-3 py-1 font-bold">{ch?.name ?? "National"}</span>
          </div>
          <h1 className="mt-5 font-heading text-[clamp(2.2rem,5.4vw,4rem)] font-extrabold leading-[1] tracking-[-0.04em]">
            {a.title}
          </h1>
          <p className="mt-3 text-sm font-semibold text-muted">{date}</p>
        </Reveal>

        <Reveal className="mt-10">
          <p className="whitespace-pre-wrap text-lg leading-relaxed text-foreground/85">{a.body}</p>
        </Reveal>

        <Reveal className="mt-14">
          <div className="rounded-[1.6rem] border border-line bg-card p-6">
            <h2 className="font-heading text-xl font-extrabold">Share this update</h2>
            <div className="mt-4">
              <ShareButtons url={`${MAIN}/updates/${a.slug}`} title={a.title} />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}