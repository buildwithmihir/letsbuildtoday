import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import EnquiryForm from "@/components/forms/EnquiryForm";
import { getSiteContent } from "@/lib/content";
import { contactDetails } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Write to Let’s Build Today: general enquiries, partnership enquiries and anything else.",
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const content = await getSiteContent();
  const c = contactDetails(content);
  const hasDetails = Boolean(c.email || c.phone || c.address || c.socials.length);

  return (
    <>
      <section className="relative overflow-hidden px-5 pb-10 pt-36 sm:px-8 lg:px-12 lg:pt-44">
        <span aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-sun/90" />
        <div className="relative mx-auto max-w-[1400px]">
          <Reveal y={20}>
            <p className="eyebrow text-brand">Contact</p>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="mt-5 max-w-4xl font-heading text-[clamp(2.8rem,7vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.045em]">
              Let&rsquo;s talk.
            </h1>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
              A question, an idea or a wish to work together? Write to us and
              our team will reply.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="px-5 pb-8 sm:px-8 lg:px-12">
        <div className="mx-auto grid max-w-[1400px] gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <div className="h-full rounded-[1.8rem] bg-foreground p-8 text-white">
              <h2 className="font-heading text-2xl font-extrabold">Reach us</h2>
              {hasDetails ? (
                <dl className="mt-6 space-y-5">
                  {c.email && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-white/60">Email</dt>
                      <dd className="mt-1 break-all text-lg font-bold">
                        <a href={`mailto:${c.email}`} className="hover:text-sun">{c.email}</a>
                      </dd>
                    </div>
                  )}
                  {c.phone && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-white/60">Phone</dt>
                      <dd className="mt-1 text-lg font-bold">
                        <a href={`tel:${c.phone.replace(/[\s()-]/g, "")}`} className="hover:text-sun">{c.phone}</a>
                      </dd>
                    </div>
                  )}
                  {c.address && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-white/60">Address</dt>
                      <dd className="mt-1 whitespace-pre-line text-lg font-bold">{c.address}</dd>
                    </div>
                  )}
                  {c.socials.length > 0 && (
                    <div>
                      <dt className="text-xs font-bold uppercase tracking-wider text-white/60">Follow us</dt>
                      <dd className="mt-2 flex flex-wrap gap-2">
                        {c.socials.map((s) => (
                          <a
                            key={s.label}
                            href={s.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-white/30 px-4 py-1.5 text-sm font-bold transition-colors hover:border-sun hover:text-sun"
                          >
                            {s.label} ↗
                          </a>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="mt-4 text-white/70">
                  Use the form to send us a message. Our contact details will
                  be published here soon.
                </p>
              )}

              <p className="mt-8 border-t border-white/15 pt-6 text-sm text-white/70">
                Want to work with us as an organisation? See{" "}
                <Link href="/partners" className="font-bold text-white underline underline-offset-2 hover:text-sun">
                  our partners
                </Link>{" "}
                and send a partnership enquiry.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <EnquiryForm mode="contact" />
          </Reveal>
        </div>
      </section>
    </>
  );
}