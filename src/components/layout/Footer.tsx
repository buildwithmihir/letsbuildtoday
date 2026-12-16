import Link from "next/link";
import { Logo } from "@/components/layout/Navbar";
import NewsletterForm from "@/components/forms/NewsletterForm";
import { getSiteContent } from "@/lib/content";
import { contactDetails } from "@/lib/contact";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/agenda", label: "Development Agenda" },
  { href: "/problems", label: "Problems" },
  { href: "/ideas", label: "Ideas & Solutions" },
  { href: "/events", label: "Events & Initiatives" },
  { href: "/gallery", label: "Gallery & Stories" },
  { href: "/impact", label: "Impact" },
  { href: "/updates", label: "Latest Updates" },
  { href: "/chapters", label: "Chapters" },
  { href: "/partners", label: "Our Partners" },
  { href: "/contact", label: "Contact" },
];

const TAKE_PART = [
  { href: "/get-involved", label: "Get Involved" },
  { href: "/submit-problem", label: "Submit a Problem" },
  { href: "/submit-idea", label: "Share an Idea" },
  { href: "/track", label: "Track a Report" },
  { href: "/search", label: "Search" },
];

const LEGAL = [
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/terms", label: "Terms & Conditions" },
];

const linkClass =
  "text-[15px] font-semibold text-white/80 transition-colors hover:text-brand";

export default async function Footer() {
  const content = await getSiteContent();
  const c = contactDetails(content);

  return (
    <footer className="relative z-30 mt-32 bg-foreground text-white">
      {/* Newsletter */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1400px] items-center gap-8 px-5 py-12 sm:px-8 lg:grid-cols-2 lg:px-12">
          <div>
            <p className="eyebrow text-brand">Stay in the loop</p>
            <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
              News, events and progress, in your inbox.
            </h2>
          </div>
          <NewsletterForm source="footer" />
        </div>
      </div>

      <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-12">
        <div>
          <Logo light />
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/65">
            A youth-led initiative bringing people together to identify
            real-world challenges, develop practical solutions and take action
            for a better tomorrow.
          </p>
          {c.socials.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {c.socials.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${s.label} (opens in a new tab)`}
                    className="rounded-full border border-white/25 px-4 py-1.5 text-sm font-bold text-white/85 transition-colors hover:border-brand hover:text-brand"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="eyebrow text-brand">Explore</p>
          <ul className="mt-5 space-y-3">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow text-brand">Take part</p>
          <ul className="mt-5 space-y-3">
            {TAKE_PART.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow text-brand">Legal</p>
          <ul className="mt-5 space-y-3">
            {LEGAL.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>{link.label}</Link>
              </li>
            ))}
          </ul>

          {(c.email || c.phone) && (
            <>
              <p className="eyebrow mt-8 text-brand">Contact</p>
              <ul className="mt-4 space-y-2">
                {c.email && (
                  <li>
                    <a href={`mailto:${c.email}`} className={`${linkClass} break-all`}>{c.email}</a>
                  </li>
                )}
                {c.phone && (
                  <li>
                    <a href={`tel:${c.phone.replace(/[\s()-]/g, "")}`} className={linkClass}>{c.phone}</a>
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center justify-between gap-2 px-5 py-6 text-sm text-white/50 sm:flex-row sm:px-8 lg:px-12">
          <p>© {new Date().getFullYear()} Let&apos;s Build Today. All rights reserved.</p>
          <p>Built by the youth, for the nation.</p>
        </div>
      </div>
    </footer>
  );
}