import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isTopAdmin, requireAdmin, ROLE_LABELS } from "@/lib/admin";

export const metadata: Metadata = { title: "Dashboard" };

const FORM_LABEL: Record<string, string> = {
  student: "Student",
  volunteer: "Volunteer",
  ambassador: "Campus Ambassador",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  shortlisted: "bg-sky-100 text-sky-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

function StatCard({
  label,
  value,
  note,
  accent = false,
}: {
  label: string;
  value: number;
  note?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-[1.5rem] border p-6 ${
        accent ? "border-transparent bg-foreground text-white" : "border-line bg-card"
      }`}
    >
      <p className={`text-sm font-bold ${accent ? "text-white/70" : "text-muted"}`}>{label}</p>
      <p className="mt-3 font-heading text-5xl font-extrabold tracking-tight">
        {value.toLocaleString("en-IN")}
      </p>
      {note && (
        <p className={`mt-2 text-sm ${accent ? "text-white/60" : "text-muted"}`}>{note}</p>
      )}
    </div>
  );
}

// A card that links to the page where the work is waiting
function Attention({
  href,
  label,
  n,
  hint,
}: {
  href: string;
  label: string;
  n: number;
  hint: string;
}) {
  const hot = n > 0;
  return (
    <Link
      href={href}
      className={`block rounded-[1.5rem] border p-5 transition-colors ${
        hot
          ? "border-brand/50 bg-brand/5 hover:border-brand"
          : "border-line bg-card hover:border-brand"
      }`}
    >
      <p className="text-sm font-bold text-muted">{label}</p>
      <p
        className={`mt-2 font-heading text-4xl font-extrabold tracking-tight ${
          hot ? "text-brand" : ""
        }`}
      >
        {n.toLocaleString("en-IN")}
      </p>
      <p className="mt-1 text-sm text-muted">{hot ? hint : "All clear"}</p>
    </Link>
  );
}

export default async function DashboardPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const supabase = await createClient();
  const top = isTopAdmin(admin.role);

  // These queries run as the logged-in admin, so the database itself
  // limits chapter admins to their own chapter's data (RLS).
  const head = { count: "exact" as const, head: true };
  const apps = () => supabase.from("applications").select("id", head);
  const since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
  const week = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  const [
    total,
    student,
    volunteer,
    ambassador,
    pending,
    shortlisted,
    approved,
    rejected,
    chapters,
    codes,
    recent,
    trend,
    problemsPending,
    problemsAll,
    problemsVerified,
    ideasPending,
    ideasAll,
    ideasApproved,
    enquiriesNew,
    regsAll,
    subscribers,
    failedEmails,
    byChapterRows,
    refRows,
  ] = await Promise.all([
    apps(),
    apps().eq("form_type", "student"),
    apps().eq("form_type", "volunteer"),
    apps().eq("form_type", "ambassador"),
    apps().eq("status", "pending"),
    apps().eq("status", "shortlisted"),
    apps().eq("status", "approved"),
    apps().eq("status", "rejected"),
    supabase.from("chapters").select("id", head).eq("is_active", true),
    supabase.from("referral_codes").select("id", head).eq("is_active", true),
    supabase
      .from("applications")
      .select("application_code, full_name, form_type, status, created_at, chapters(name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("applications").select("created_at").gte("created_at", since).limit(5000),
    supabase.from("problems").select("id", head).eq("review_status", "pending"),
    supabase.from("problems").select("id", head),
    supabase.from("problems").select("id", head).eq("review_status", "verified"),
    supabase.from("ideas").select("id", head).eq("review_status", "pending"),
    supabase.from("ideas").select("id", head),
    supabase.from("ideas").select("id", head).eq("review_status", "approved"),
    supabase.from("enquiries").select("id", head).eq("status", "new"),
    supabase.from("event_registrations").select("id", head),
    top
      ? supabase.from("newsletter_subscribers").select("id", head).eq("status", "subscribed")
      : Promise.resolve({ count: 0 as number | null }),
    top
      ? supabase
          .from("email_logs")
          .select("id", head)
          .eq("status", "failed")
          .gte("created_at", week)
      : Promise.resolve({ count: 0 as number | null }),
    supabase.from("applications").select("chapter_id, chapters(name)").limit(5000),
    supabase
      .from("applications")
      .select("referral_code")
      .not("referral_code", "is", null)
      .limit(5000),
  ]);

  const totalCount = total.count ?? 0;
  const byForm = [
    { key: "student", n: student.count ?? 0 },
    { key: "volunteer", n: volunteer.count ?? 0 },
    { key: "ambassador", n: ambassador.count ?? 0 },
  ];

  // submissions per day for the last 14 days (India time)
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    return {
      key: dayKey.format(d),
      label: d.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
      }),
      n: 0,
    };
  });
  for (const row of trend.data ?? []) {
    const day = days.find((d) => d.key === dayKey.format(new Date(row.created_at)));
    if (day) day.n += 1;
  }
  const maxDay = Math.max(1, ...days.map((d) => d.n));
  const last14 = days.reduce((sum, d) => sum + d.n, 0);

  // applications per chapter
  const chapterTally = new Map<string, number>();
  for (const r of byChapterRows.data ?? []) {
    const ch = Array.isArray(r.chapters) ? r.chapters[0] : r.chapters;
    const name = ch?.name ?? "-";
    chapterTally.set(name, (chapterTally.get(name) ?? 0) + 1);
  }
  const byChapter = [...chapterTally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const maxChapter = Math.max(1, ...byChapter.map(([, n]) => n));

  // top referral codes
  const refTally = new Map<string, number>();
  for (const r of refRows.data ?? []) {
    const code = String(r.referral_code);
    refTally.set(code, (refTally.get(code) ?? 0) + 1);
  }
  const topRefs = [...refTally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const { data: refNames } = topRefs.length
    ? await supabase
        .from("referral_codes")
        .select("code, ambassador_name")
        .in(
          "code",
          topRefs.map(([c]) => c)
        )
    : { data: [] as { code: string; ambassador_name: string }[] };
  const nameOf = new Map((refNames ?? []).map((r) => [r.code, r.ambassador_name]));

  const firstName = admin.fullName.split(" ")[0];
  const scope = top
    ? "You can see data from all chapters."
    : `You can see data for ${admin.chapterName ?? "your chapter"}.`;

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">{ROLE_LABELS[admin.role]}</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Welcome, {firstName}
      </h1>
      <p className="mt-2 text-muted">{scope}</p>

      {/* Needs attention */}
      <h2 className="mt-8 font-heading text-xl font-extrabold">Needs your attention</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Attention
          href="/admin/applications/student?status=pending"
          label="Applications to review"
          n={pending.count ?? 0}
          hint="Pending applications"
        />
        <Attention
          href="/admin/problems?review=pending"
          label="Problems to review"
          n={problemsPending.count ?? 0}
          hint="Reported, not yet verified"
        />
        <Attention
          href="/admin/ideas?review=pending"
          label="Ideas to review"
          n={ideasPending.count ?? 0}
          hint="Shared, not yet approved"
        />
        <Attention
          href="/admin/enquiries?status=new"
          label="New messages"
          n={enquiriesNew.count ?? 0}
          hint="Waiting for a reply"
        />
      </div>

      {/* Key numbers */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total applications" value={totalCount} accent />
        <StatCard
          label="Waiting for review"
          value={pending.count ?? 0}
          note="Pending applications"
        />
        <StatCard label="Approved" value={approved.count ?? 0} />
        <StatCard label="Active chapters" value={chapters.count ?? 0} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Shortlisted" value={shortlisted.count ?? 0} />
        <StatCard label="Rejected" value={rejected.count ?? 0} />
        <StatCard
          label="Active referral codes"
          value={codes.count ?? 0}
          note="Campus Ambassador codes"
        />
      </div>

      {/* Content numbers */}
      <h2 className="mt-10 font-heading text-xl font-extrabold">Across the platform</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Problems reported"
          value={problemsAll.count ?? 0}
          note={`${(problemsVerified.count ?? 0).toLocaleString("en-IN")} verified`}
        />
        <StatCard
          label="Ideas shared"
          value={ideasAll.count ?? 0}
          note={`${(ideasApproved.count ?? 0).toLocaleString("en-IN")} approved`}
        />
        <StatCard label="Event registrations" value={regsAll.count ?? 0} />
        {top ? (
          <StatCard
            label="Newsletter subscribers"
            value={subscribers.count ?? 0}
            note={
              (failedEmails.count ?? 0) > 0
                ? `${failedEmails.count} email(s) failed this week`
                : "No failed emails this week"
            }
          />
        ) : (
          <StatCard label="Your chapter" value={chapters.count ?? 0} note="Active chapters you manage" />
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Last 14 days */}
        <section className="rounded-[1.5rem] border border-line bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-xl font-extrabold">Submissions, last 14 days</h2>
            <p className="text-sm font-semibold text-muted">{last14} total</p>
          </div>

          <div
            className="mt-6 flex h-44 items-end gap-1.5"
            role="img"
            aria-label={`Bar chart of daily submissions. ${last14} in the last 14 days.`}
          >
            {days.map((d) => (
              <div
                key={d.key}
                className="group relative flex h-full flex-1 flex-col justify-end"
                title={`${d.label}: ${d.n}`}
              >
                <div
                  className={`w-full rounded-t-md transition-colors ${
                    d.n > 0 ? "bg-brand group-hover:bg-brand-dark" : "bg-line"
                  }`}
                  style={{ height: `${Math.max(4, (d.n / maxDay) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs font-semibold text-muted">
            <span>{days[0].label}</span>
            <span>{days[days.length - 1].label}</span>
          </div>
        </section>

        {/* By form */}
        <section className="rounded-[1.5rem] border border-line bg-card p-6">
          <h2 className="font-heading text-xl font-extrabold">By form</h2>
          <div className="mt-6 space-y-5">
            {byForm.map(({ key, n }) => (
              <div key={key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-bold">{FORM_LABEL[key]}</span>
                  <span className="font-semibold text-muted">{n}</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{
                      width: totalCount ? `${Math.round((n / totalCount) * 100)}%` : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* By chapter */}
        <section className="rounded-[1.5rem] border border-line bg-card p-6">
          <h2 className="font-heading text-xl font-extrabold">Applications by chapter</h2>
          {byChapter.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No applications yet.</p>
          ) : (
            <div className="mt-6 space-y-5">
              {byChapter.map(([name, n]) => (
                <div key={name}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-bold">{name}</span>
                    <span className="font-semibold text-muted">{n}</span>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-foreground"
                      style={{ width: `${Math.round((n / maxChapter) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top referral codes */}
        <section className="rounded-[1.5rem] border border-line bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-xl font-extrabold">Top referral codes</h2>
            <Link
              href="/admin/referrals"
              className="text-sm font-bold text-brand underline-offset-4 hover:underline"
            >
              Manage
            </Link>
          </div>
          {topRefs.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No registration has used a referral code yet.</p>
          ) : (
            <ul className="mt-6 divide-y divide-line">
              {topRefs.map(([code, n]) => (
                <li key={code} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-extrabold tracking-wider">{code}</p>
                    <p className="truncate text-sm text-muted">{nameOf.get(code) ?? "-"}</p>
                  </div>
                  <span className="font-heading text-2xl font-extrabold">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent applications */}
      <section className="mt-6 rounded-[1.5rem] border border-line bg-card p-6">
        <h2 className="font-heading text-xl font-extrabold">Recent applications</h2>

        {(recent.data ?? []).length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-line px-4 py-10 text-center text-muted">
            No applications yet. They will appear here as soon as someone applies.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="py-3 pr-4 font-bold">Reference</th>
                  <th className="py-3 pr-4 font-bold">Name</th>
                  <th className="py-3 pr-4 font-bold">Form</th>
                  <th className="py-3 pr-4 font-bold">Chapter</th>
                  <th className="py-3 pr-4 font-bold">Status</th>
                  <th className="py-3 font-bold">Received</th>
                </tr>
              </thead>
              <tbody>
                {(recent.data ?? []).map((row) => {
                  const chapter = Array.isArray(row.chapters) ? row.chapters[0] : row.chapters;
                  return (
                    <tr
                      key={row.application_code}
                      className="border-b border-line/60 last:border-0"
                    >
                      <td className="py-3 pr-4 font-mono text-xs font-bold">
                        {row.application_code}
                      </td>
                      <td className="py-3 pr-4 font-semibold">{row.full_name}</td>
                      <td className="py-3 pr-4">{FORM_LABEL[row.form_type]}</td>
                      <td className="py-3 pr-4">{chapter?.name ?? "-"}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                            STATUS_STYLE[row.status] ?? "bg-line"
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="py-3 text-muted">
                        {new Date(row.created_at).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}