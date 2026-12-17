"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Logo } from "@/components/layout/Navbar";
import { createClient } from "@/lib/supabase/client";

type Props = { name: string; roleLabel: string; chapterName: string | null };

// "ready: false" items are shown as "Soon"
const NAV = [
  {
    href: "/admin/dashboard",
    match: "/admin/dashboard",
    label: "Dashboard",
    ready: true,
  },
  {
    href: "/admin/applications/student",
    match: "/admin/applications",
    label: "Applications",
    ready: true,
  },
  {
    href: "/admin/problems",
    match: "/admin/problems",
    label: "Problems",
    ready: true,
  },
  { href: "/admin/ideas", match: "/admin/ideas", label: "Ideas", ready: true },
  {
    href: "/admin/events",
    match: "/admin/events",
    label: "Events",
    ready: true,
  },
  {
    href: "/admin/scan",
    match: "/admin/scan",
    label: "Scan entry passes",
    ready: true,
  },
  {
    href: "/admin/volunteers",
    match: "/admin/volunteers",
    label: "Volunteer scanners",
    ready: true,
  },
  {
    href: "/admin/gallery",
    match: "/admin/gallery",
    label: "Gallery",
    ready: true,
  },
  {
    href: "/admin/announcements",
    match: "/admin/announcements",
    label: "Announcements",
    ready: true,
  },
  {
    href: "/admin/impact",
    match: "/admin/impact",
    label: "Impact",
    ready: true,
  },
  {
    href: "/admin/partners",
    match: "/admin/partners",
    label: "Partners",
    ready: true,
  },
  {
    href: "/admin/enquiries",
    match: "/admin/enquiries",
    label: "Enquiries",
    ready: true,
  },
  {
    href: "/admin/subscribers",
    match: "/admin/subscribers",
    label: "Subscribers",
    ready: true,
  },
  {
    href: "/admin/newsletter",
    match: "/admin/newsletter",
    label: "Newsletter",
    ready: true,
  },
  {
    href: "/admin/agenda",
    match: "/admin/agenda",
    label: "Development agenda",
    ready: true,
  },
  {
    href: "/admin/forms",
    match: "/admin/forms",
    label: "Form settings",
    ready: true,
  },
  {
    href: "/admin/referrals",
    match: "/admin/referrals",
    label: "Referral codes",
    ready: true,
  },
  {
    href: "/admin/people",
    match: "/admin/people",
    label: "People",
    ready: true,
  },
  {
    href: "/admin/chapters",
    match: "/admin/chapters",
    label: "Chapters",
    ready: true,
  },
  {
    href: "/admin/content",
    match: "/admin/content",
    label: "Site content",
    ready: true,
  },
  {
    href: "/admin/emails",
    match: "/admin/emails",
    label: "Email log",
    ready: true,
  },
  {
    href: "/admin/activity",
    match: "/admin/activity",
    label: "Activity log",
    ready: true,
  },
  {
    href: "/admin/privacy",
    match: "/admin/privacy",
    label: "Data requests",
    ready: true,
  },
  {
    href: "/admin/health",
    match: "/admin/health",
    label: "System check",
    ready: true,
  },
];

function Panel({
  name,
  roleLabel,
  chapterName,
  onNavigate,
}: Props & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const signOut = async () => {
    setLeaving(true);
    await createClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const onAccount = pathname.startsWith("/admin/account");

  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pt-7">
        <Logo />
        <p className="eyebrow mt-5 text-brand">Admin panel</p>
      </div>

      <nav className="mt-6 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Admin">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.match);
          if (!item.ready) {
            return (
              <span
                key={item.href}
                aria-disabled="true"
                className="flex cursor-not-allowed items-center justify-between rounded-xl px-3 py-2.5 text-[15px] font-semibold text-foreground/35"
              >
                {item.label}
                <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                  Soon
                </span>
              </span>
            );
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center rounded-xl px-3 py-2.5 text-[15px] font-bold transition-colors ${
                active
                  ? "bg-foreground text-white"
                  : "text-foreground/80 hover:bg-foreground/5 hover:text-brand"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line p-5">
        <p className="truncate text-sm font-bold">{name}</p>
        <p className="mt-0.5 text-xs font-semibold text-brand">{roleLabel}</p>
        {chapterName && <p className="mt-0.5 truncate text-xs text-muted">{chapterName}</p>}
        <Link
          href="/admin/account"
          onClick={onNavigate}
          aria-current={onAccount ? "page" : undefined}
          className={`mt-4 block w-full rounded-full border px-4 py-2.5 text-center text-sm font-bold transition-colors ${
            onAccount
              ? "border-foreground bg-foreground text-white"
              : "border-line hover:border-brand hover:text-brand"
          }`}
        >
          My account
        </Link>
        <button
          type="button"
          onClick={signOut}
          disabled={leaving}
          className="mt-2 w-full rounded-full border border-line px-4 py-2.5 text-sm font-bold transition-colors hover:border-brand hover:text-brand disabled:opacity-60"
        >
          {leaving ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}

export default function AdminSidebar(props: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // close the mobile menu when the page changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-[270px] shrink-0 border-r border-line bg-card lg:block">
        <Panel {...props} />
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-background/90 px-5 py-3 backdrop-blur-xl lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-full border border-line bg-card px-4 py-2 text-sm font-bold"
        >
          Menu
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-40 bg-foreground/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[280px] bg-card shadow-2xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <Panel {...props} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}