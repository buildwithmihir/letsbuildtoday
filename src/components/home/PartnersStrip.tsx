import Reveal from "@/components/ui/Reveal";
import Button from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/server";

// Logos of partners that are confirmed. Hidden when there are none.
export default async function PartnersStrip() {
  const supabase = await createClient();
  // explicit filter: a logged-in admin must not see hidden partners here
  const { data } = await supabase
    .from("partners")
    .select("id, name, logo_url, website_url")
    .eq("is_active", true)
    .order("display_order")
    .order("name")
    .limit(12);

  const partners = data ?? [];
  if (partners.length === 0) return null;

  return (
    // z-30: sits above the ribbon
    <section className="relative z-30 px-5 pb-24 sm:px-8 lg:px-12 lg:pb-32">
      <div className="mx-auto max-w-[1400px]">
        <Reveal>
          <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow text-brand">Partners &amp; supporters</p>
              <h2 className="mt-3 font-heading text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold leading-[1] tracking-[-0.04em]">
                Stronger together.
              </h2>
            </div>
            <Button href="/partners" variant="outline" arrow>
              All partners
            </Button>
          </div>
        </Reveal>

        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {partners.map((p, i) => {
            const tile = (
              <div className="flex h-28 items-center justify-center rounded-2xl border border-line bg-white p-4 transition-transform duration-300 hover:-translate-y-1">
                {p.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.logo_url}
                    alt={`${p.name} logo`}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-center font-heading text-base font-extrabold text-foreground/50">
                    {p.name}
                  </span>
                )}
              </div>
            );
            return (
              <li key={p.id}>
                <Reveal delay={(i % 6) * 0.05} y={24}>
                  {p.website_url ? (
                    <a
                      href={p.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${p.name} (opens in a new tab)`}
                    >
                      {tile}
                    </a>
                  ) : (
                    tile
                  )}
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}