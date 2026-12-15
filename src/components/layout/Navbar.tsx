"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Button from "@/components/ui/Button";

type Child = { href: string; label: string; hint: string };
type Item = { label: string; href: string };
type Group = { label: string; children: Child[] };
type Entry = Item | Group;

// To add a page to the menu later, add it here (new pages go in "Explore").
const NAV: Entry[] = [
  { label: "Home", href: "/" },
  {
    label: "About",
    children: [
      { href: "/about", label: "About Us", hint: "Who we are and why we exist" },
      { href: "/impact", label: "Impact & Transparency", hint: "Verified numbers, reports and achievements" },
      { href: "/partners", label: "Our Partners", hint: "Organisations that stand with us" },
      { href: "/contact", label: "Contact", hint: "Write to us" },
    ],
  },
  {
    label: "Explore",
    children: [
      { href: "/agenda", label: "Development Agenda", hint: "The areas we work on" },
      { href: "/problems", label: "Problems", hint: "Verified real-world problems" },
      { href: "/ideas", label: "Ideas & Solutions", hint: "Practical ideas, from thought to delivered" },
      { href: "/events", label: "Events & Initiatives", hint: "Upcoming events and past activities" },
      { href: "/gallery", label: "Gallery & Stories", hint: "Photos, videos and stories from the field" },
      { href: "/updates", label: "Latest Updates", hint: "Announcements and news" },
    ],
  },
  { label: "Chapters", href: "/chapters" },
  { label: "Get Involved", href: "/get-involved" },
];

const isGroup = (e: Entry): e is Group => "children" in e;

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      {/* On dark backgrounds the teal part of the mark would vanish, so it sits on a cream chip */}
      <span className={light ? "rounded-xl bg-background p-1.5" : ""}>
        <Image
          src="/images/logo-mark.png"
          alt=""
          width={507}
          height={700}
          priority
          className="h-11 w-auto"
        />
      </span>
      <span className="font-heading text-[19px] font-extrabold uppercase leading-[0.92] tracking-tight">
        <span className={`block ${light ? "text-white" : "text-foreground"}`}>
          Let&rsquo;s
        </span>
        <span className="block text-brand">Build</span>
        <span className={`block ${light ? "text-white" : "text-foreground"}`}>
          Today
        </span>
      </span>
    </span>
  );
}

function DesktopLink({ item, pathname }: { item: Item; pathname: string }) {
  const active =
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  return (
    <Link href={item.href} className="group relative py-2 text-[15px] font-bold">
      <span
        className={`transition-colors duration-300 ${
          active ? "text-foreground" : "text-foreground/75 group-hover:text-brand"
        }`}
      >
        {item.label}
      </span>
      {active ? (
        <motion.span
          layoutId="nav-underline"
          className="absolute inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-brand"
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
        />
      ) : (
        <span className="absolute inset-x-0 -bottom-0.5 h-[3px] origin-left scale-x-0 rounded-full bg-brand/60 transition-transform duration-300 group-hover:scale-x-100" />
      )}
    </Link>
  );
}

function DesktopGroup({ group, pathname }: { group: Group; pathname: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const active = group.children.some((c) => pathname.startsWith(c.href));

  // close when the page changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div
      ref={wrap}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
      onBlur={(e) => {
        // close when the focus leaves the whole menu
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="group relative flex items-center gap-1 py-2 text-[15px] font-bold"
      >
        <span
          className={`transition-colors duration-300 ${
            active || open ? "text-foreground" : "text-foreground/75 group-hover:text-brand"
          }`}
        >
          {group.label}
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
          className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {active ? (
          <motion.span
            layoutId="nav-underline"
            className="absolute inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-brand"
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          />
        ) : (
          <span className="absolute inset-x-0 -bottom-0.5 h-[3px] origin-left scale-x-0 rounded-full bg-brand/60 transition-transform duration-300 group-hover:scale-x-100" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3"
          >
            <ul className="w-72 rounded-2xl border border-line bg-card p-2 shadow-[0_30px_60px_-30px_rgba(15,56,58,0.45)]">
              {group.children.map((c) => {
                const on = pathname.startsWith(c.href);
                return (
                  <li key={c.href}>
                    <Link
                      href={c.href}
                      onClick={() => setOpen(false)}
                      aria-current={on ? "page" : undefined}
                      className={`block rounded-xl px-4 py-3 transition-colors hover:bg-foreground/5 ${
                        on ? "bg-foreground/5" : ""
                      }`}
                    >
                      <span className="block text-[15px] font-bold">{c.label}</span>
                      <span className="mt-0.5 block text-xs text-muted">{c.hint}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock page scroll while the mobile menu is open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled
          ? "border-b border-line bg-background/80 py-2 backdrop-blur-xl"
          : "bg-transparent py-4"
      }`}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          aria-label="Let's Build Today home"
          onClick={() => setOpen(false)}
        >
          <Logo />
        </Link>

        {/* Desktop links (hamburger menu below 1024px) */}
        <nav className="hidden items-center gap-6 lg:flex xl:gap-9" aria-label="Main">
          {NAV.map((entry) =>
            isGroup(entry) ? (
              <DesktopGroup key={entry.label} group={entry} pathname={pathname} />
            ) : (
              <DesktopLink key={entry.href} item={entry} pathname={pathname} />
            )
          )}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden xl:block">
            <Button href="/submit-problem" variant="outline">
              Submit a Problem
            </Button>
          </div>
          <div className="hidden lg:block">
            <Button href="/get-involved" arrow>
              Join the Movement
            </Button>
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="relative z-50 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="relative block h-3.5 w-5">
              <span
                className={`absolute left-0 h-0.5 w-5 rounded bg-foreground transition-all duration-300 ${
                  open ? "top-1.5 rotate-45" : "top-0"
                }`}
              />
              <span
                className={`absolute left-0 top-1.5 h-0.5 w-5 rounded bg-foreground transition-opacity duration-300 ${
                  open ? "opacity-0" : "opacity-100"
                }`}
              />
              <span
                className={`absolute left-0 h-0.5 w-5 rounded bg-foreground transition-all duration-300 ${
                  open ? "top-1.5 -rotate-45" : "top-3"
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-background px-6 pb-10 pt-28 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {NAV.map((entry, i) => (
                <motion.div
                  key={entry.label}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + i * 0.06, duration: 0.4 }}
                >
                  {isGroup(entry) ? (
                    <div className="border-b border-line py-3.5">
                      <p className="eyebrow text-brand">{entry.label}</p>
                      <ul className="mt-2">
                        {entry.children.map((c) => (
                          <li key={c.href}>
                            <Link
                              href={c.href}
                              onClick={() => setOpen(false)}
                              className="block py-1.5 font-heading text-2xl font-extrabold tracking-tight sm:text-3xl"
                            >
                              {c.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <Link
                      href={entry.href}
                      onClick={() => setOpen(false)}
                      className="block border-b border-line py-3.5 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl"
                    >
                      {entry.label}
                    </Link>
                  )}
                </motion.div>
              ))}
            </nav>
            <motion.div
              className="mt-auto flex flex-col gap-3 pt-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Button
                href="/submit-problem"
                variant="outline"
                className="w-full"
              >
                Submit a Problem
              </Button>
              <Button href="/get-involved" arrow className="w-full">
                Join the Movement
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}