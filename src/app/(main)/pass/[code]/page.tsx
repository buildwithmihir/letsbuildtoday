import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtDateTime } from "@/lib/events";

export const metadata: Metadata = {
  title: "Entry pass",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }> };

export default async function PassPage({ params }: Props) {
  const { code: raw } = await params;
  const code = raw.toUpperCase();
  if (!/^REG-[A-Z0-9]{8}$/.test(code)) notFound();

  const db = createAdminClient();
  // only the name and the event are read: no email, phone or age
  const { data: reg } = await db
    .from("event_registrations")
    .select("full_name, status, checked_in_at, event_id")
    .eq("reg_code", code)
    .maybeSingle();
  if (!reg) notFound();

  const { data: ev } = await db
    .from("events")
    .select("slug, title, starts_at, venue, city, state, status")
    .eq("id", reg.event_id)
    .maybeSingle();
  if (!ev || ev.status !== "published") notFound();

  const where = [ev.venue, ev.city, ev.state].filter(Boolean).join(", ");
  const cancelled = reg.status === "cancelled";
  const used = reg.status === "attended";

  return (
    <section className="px-5 pb-8 pt-36 sm:px-8 lg:px-12 lg:pt-44">
      <div className="mx-auto max-w-md">
        <p className="eyebrow text-brand">Entry pass</p>
        <h1 className="mt-4 font-heading text-[clamp(2rem,6vw,3rem)] font-extrabold leading-[1] tracking-[-0.04em]">
          {ev.title}
        </h1>

        <div className="mt-8 overflow-hidden rounded-[2rem] border border-line bg-card shadow-[0_30px_60px_-40px_rgba(15,56,58,0.4)]">
          <div className="bg-foreground px-6 py-5 text-white">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">
              Name
            </p>
            <p className="mt-1 font-heading text-2xl font-extrabold">
              {reg.full_name}
            </p>
          </div>

          <div className="px-6 py-6">
            {cancelled ? (
              <p className="rounded-2xl bg-red-50 px-4 py-6 text-center text-sm font-bold text-red-800">
                This registration was cancelled, so the pass is not valid.
              </p>
            ) : (
              <>
                <div className="mx-auto w-fit rounded-2xl border border-line bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/pass/${code}/qr.png`}
                    alt={`QR code of entry pass ${code}`}
                    width={240}
                    height={240}
                    className={`h-60 w-60 ${used ? "opacity-40" : ""}`}
                  />
                </div>
                {used && (
                  <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-800">
                    Checked in
                    {reg.checked_in_at
                      ? ` on ${fmtDateTime(reg.checked_in_at)}`
                      : ""}
                  </p>
                )}
              </>
            )}

            <p className="mt-5 text-center font-mono text-lg font-extrabold tracking-[0.2em]">
              {code}
            </p>

            <dl className="mt-6 space-y-3 border-t border-line pt-5 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                  When
                </dt>
                <dd className="mt-0.5 font-bold">
                  {fmtDateTime(ev.starts_at)}
                </dd>
              </div>
              {where && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-muted">
                    Where
                  </dt>
                  <dd className="mt-0.5 font-bold">{where}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-muted">
          Show this QR code at the entrance. Keep this page open on your phone,
          or take a screenshot.
        </p>
        <p className="mt-4">
          <Link
            href={`/events/${ev.slug}`}
            className="text-sm font-bold text-brand underline-offset-4 hover:underline"
          >
            About this event →
          </Link>
        </p>
      </div>
    </section>
  );
}
