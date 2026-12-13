import Link from "next/link";
import { Logo } from "@/components/layout/Navbar";
import { getSiteContent } from "@/lib/content";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/chapters", label: "Chapters" },
  { href: "/get-involved", label: "Get Involved" },
];

const LEGAL = [
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/terms", label: "Terms & Conditions" },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function Footer() {
  const { contact_email } = await getSiteContent();
  const email = EMAIL.test(contact_email.trim()) ? contact_email.trim() : "";

  return (
    <footer className="relative z-30 mt-32 bg-foreground text-white">
      <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr] lg:px-12">
        <div>
          <Logo light />
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/65">
            A youth-led initiative bringing people together to identify
            real-world challenges, develop practical solutions and take action
            for a better tomorrow.
          </p>
        </div>

        <div>
          <p className="eyebrow text-brand">Explore</p>
          <ul className="mt-5 space-y-3">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-[15px] font-semibold text-white/80 transition-colors hover:text-brand"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow text-brand">Legal</p>
          <ul className="mt-5 space-y-3">
            {LEGAL.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-[15px] font-semibold text-white/80 transition-colors hover:text-brand"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          {email && (
            <>
              <p className="eyebrow mt-8 text-brand">Contact</p>
              <a
                href={`mailto:${email}`}
                className="mt-4 block break-all text-[15px] font-semibold text-white/80 transition-colors hover:text-brand"
              >
                {email}
              </a>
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