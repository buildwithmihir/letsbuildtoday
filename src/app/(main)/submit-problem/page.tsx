import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import ProblemForm from "@/components/forms/ProblemForm";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Submit a Problem",
  description:
    "Spot a problem around you? Report it to Let’s Build Today. Verified problems help young people and communities build practical solutions.",
};

export default async function SubmitProblemPage() {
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
          <p className="eyebrow text-brand">Submit a problem</p>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="mt-5 font-heading text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
            What problem do you keep noticing?
          </h1>
        </Reveal>
        <Reveal delay={0.2}>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
            Tell us about a real problem in your area. Our team reviews every
            report, and only verified problems are shown publicly. Your contact
            details are never shown.
          </p>
        </Reveal>

        <div className="mt-12">
          {(data ?? []).length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-line bg-card/70 px-6 py-14 text-center">
              <p className="font-heading text-2xl font-extrabold">
                Problem reporting is not available yet.
              </p>
              <p className="mt-3 text-muted">Please check back soon.</p>
            </div>
          ) : (
            <ProblemForm sectors={data ?? []} />
          )}
        </div>
      </div>
    </section>
  );
}