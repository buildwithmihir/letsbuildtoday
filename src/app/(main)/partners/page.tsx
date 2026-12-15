import type { Metadata } from "next";
import Reveal from "@/components/ui/Reveal";
import EnquiryForm from "@/components/forms/EnquiryForm";
import { createClient } from "@/lib/supabase/server";
import { PARTNER_CATEGORIES } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Our Partners",
  description:
    "The institutions, educational bodies and organisations that stand with Let’s Build Today.",
};

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const supabase = await createClient();
  // explicit filter: a logged-in admin must not see hidden partners here
  const { data } = await supabase
    .from("partners")
    .select("id, name, category, description, logo_url, website_url")
    .eq("is_active", true)
    .order("display_order")
    .order("name");

  const partners = data ?? [];
  const groups = PARTNER_CATEGORIES.map((c) => ({
    ...c,
    items: partners.filter((p) => p.category === c.value),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90" />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Partners &amp; supporters</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Stronger together.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              Only organisations that have confirmed their partnership with us
              are listed here.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1400px] space-y-16 pb-8">
          {groups.length === 0 ? (
            <div className="rounded-[1.8rem] border border-dashed border-line bg-card/60 px-6 py-16 text-center">
              <p className="font-heading text-xl font-bold">
                Our partners will be listed here once they are confirmed.
              </p>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.value}>
                <Reveal>
                  <h2 className="font-heading text-2xl font-extrabold">{g.label}</h2>
                </Reveal>
                <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((p, i) => (
                    <li key={p.id}>
                      <Reveal delay={(i % 3) * 0.08} className="h-full">
                        <div className="flex h-full flex-col rounded-[1.5rem] border border-line bg-card p-6">
                          <div className="flex h-24 items-center justify-center rounded-2xl bg-white p-3">
                            {p.logo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.logo_url}
                                alt={`${p.name} logo`}
                                loading="lazy"
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : (
                              <span className="font-heading text-xl font-extrabold text-foreground/40">
                                {p.name.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-5 font-heading text-xl font-extrabold">{p.name}</h3>
                          {p.description && (
                            <p className="mt-2 text-[15px] leading-relaxed text-muted">{p.description}</p>
                          )}
                          {p.website_url && (
                            <a
                              href={p.website_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-auto inline-block pt-5 text-sm font-bold text-brand underline-offset-4 hover:underline"
                            >
                              Visit website ↗
                            </a>
                          )}
                        </div>
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>

      <section className="px-5 pb-8 pt-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <Reveal>
            <p className="eyebrow text-brand">Partnership enquiry</p>
            <h2 className="mt-3 font-heading text-[clamp(1.8rem,3.6vw,2.6rem)] font-extrabold tracking-[-0.035em]">
              Want to partner with us?
            </h2>
            <p className="mt-3 text-lg text-muted">
              Tell us about your organisation and how we could work together.
            </p>
          </Reveal>
          <div className="mt-8">
            <EnquiryForm mode="partnership" />
          </div>
        </div>
      </section>
    </>
  );
}