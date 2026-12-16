import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import TrackForm, { type TrackResult } from "@/components/forms/TrackForm";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Track a Report",
  description:
    "Check the status of a problem you reported to Let’s Build Today.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function TrackPage() {
  // ---------- Server action: look up one report (needs the ID AND the email) ----------
  async function lookup(codeIn: string, emailIn: string): Promise<TrackResult> {
    "use server";

    const code = String(codeIn ?? "")
      .trim()
      .toUpperCase();
    const email = String(emailIn ?? "")
      .trim()
      .toLowerCase();
    const miss: TrackResult = {
      ok: false,
      error:
        "We could not find a report with that Problem ID and email address.",
    };

    if (!/^PRB-[A-Z0-9]{8}$/.test(code) || !email || email.length > 254)
      return miss;

    const db = createAdminClient();
    const { data: p } = await db
      .from("problems")
      .select(
        "id, problem_code, title, category, state, district, locality, review_status, progress, is_public, created_at",
      )
      .eq("problem_code", code)
      .eq("reporter_email", email)
      .maybeSingle();
    if (!p) return miss;

    const { data: sector } = await db
      .from("sectors")
      .select("name")
      .eq("slug", p.category)
      .maybeSingle();

    // only a verified problem shows the updates the team made public
    let updates: {
      progress: string;
      note: string | null;
      created_at: string;
    }[] = [];
    if (p.review_status === "verified") {
      const { data } = await db
        .from("problem_updates")
        .select("progress, note, created_at")
        .eq("problem_id", p.id)
        .eq("is_public", true)
        .order("created_at", { ascending: true })
        .limit(50);
      updates = data ?? [];
    }

    return {
      ok: true,
      problem: {
        code: p.problem_code,
        title: p.title,
        category: sector?.name ?? "",
        place: [p.locality, p.district, p.state].filter(Boolean).join(", "),
        submittedAt: p.created_at,
        review: p.review_status,
        progress: p.progress,
        isPublic: p.is_public,
        updates: updates.map((u) => ({
          progress: u.progress,
          note: u.note,
          at: u.created_at,
        })),
      },
    };
  }

  return (
    <section className="relative overflow-hidden px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90"
      />
      <div className="relative mx-auto max-w-2xl">
        <Reveal y={20}>
          <p className="eyebrow text-brand">Track a report</p>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="mt-5 font-heading text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
            Where does my report stand?
          </h1>
        </Reveal>
        <Reveal delay={0.2}>
          <p className="mt-6 text-lg leading-relaxed text-muted sm:text-xl">
            Enter the Problem ID from your confirmation email and the email
            address you used to report it.
          </p>
        </Reveal>
        <div className="mt-10">
          <TrackForm lookup={lookup} />
        </div>
      </div>
    </section>
  );
}
