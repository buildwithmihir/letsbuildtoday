import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import IdeaForm from "@/components/forms/IdeaForm";
import { createClient } from "@/lib/supabase/server";
import { getProblemTitle } from "@/lib/public-ideas";

export const metadata: Metadata = {
  title: "Share an Idea",
  description:
    "Have an idea to solve a real problem? Share it with Let’s Build Today. Approved ideas are shown publicly and followed through to action.",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SubmitIdeaPage({ searchParams }: Props) {
  const sp = await searchParams;
  const raw = (Array.isArray(sp.problem) ? sp.problem[0] : sp.problem) ?? "";
  const code = raw.trim().toUpperCase();

  // prefill only for a real, public problem
  let initialProblem: { code: string; title: string } | null = null;
  if (/^PRB-[A-Z0-9]{8}$/.test(code)) {
    const title = await getProblemTitle(code);
    if (title) initialProblem = { code, title };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("sectors")
    .select("slug, name")
    .eq("is_active", true)
    .order("display_order");

  return (
    <section className="relative overflow-hidden px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
      />
      <div className="relative mx-auto max-w-3xl">
        <Reveal y={20}>
          <p className="eyebrow text-brand">Share an idea</p>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="mt-5 font-heading text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
            Have an idea? Share it with us.
          </h1>
        </Reveal>
        <Reveal delay={0.2}>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
            Good ideas start with someone who cares. Tell us how a problem could
            be solved. Our team reviews every idea, and only approved ideas are
            shown publicly. Your email is never shown.
          </p>
        </Reveal>

        <div className="mt-12">
          {(data ?? []).length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-line bg-card/70 px-6 py-14 text-center">
              <p className="font-heading text-2xl font-extrabold">
                Sharing ideas is not available yet.
              </p>
              <p className="mt-3 text-muted">Please check back soon.</p>
            </div>
          ) : (
            <IdeaForm sectors={data ?? []} initialProblem={initialProblem} />
          )}
        </div>
      </div>
    </section>
  );
}