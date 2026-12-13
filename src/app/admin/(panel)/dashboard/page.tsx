import type { Metadata } from "next";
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
        accent
          ? "border-transparent bg-foreground text-white"
          : "border-line bg-card"
      }`}
    >
      <p
        className={`text-sm font-bold ${accent ? "text-white/70" : "text-muted"}`}
      >
        {label}
      </p>
      <p className="mt-3 font-heading text-5xl font-extrabold tracking-tight">
        {value.toLocaleString("en-IN")}
      </p>
      {note && (
        <p className={`mt-2 text-sm ${accent ? "text-white/60" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export default async function DashboardPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const supabase = await createClient();

  // These queries run as the logged-in admin, so the database itself
  // limits chapter admins to their own chapter's data (RLS).
  const apps = () =>
    supabase.from("applications").select("id", { count: "exact", head: true });
  const since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();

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
  ] = await Promise.all([
    apps(),
    apps().eq("form_type", "student"),
    apps().eq("form_type", "volunteer"),
    apps().eq("form_type", "ambassador"),
    apps().eq("status", "pending"),
    apps().eq("status", "shortlisted"),
    apps().eq("status", "approved"),
    apps().eq("status", "rejected"),
    supabase
      .from("chapters")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("referral_codes")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .from("applications")
      .select("application_code, full_name, form_type, status, created_at, chapters(name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("applications")
      .select("created_at")
      .gte("created_at", since)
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

  const firstName = admin.fullName.split(" ")[0];
  const scope = isTopAdmin(admin.role)
    ? "You can see data from all chapters."
    : `You can see data for ${admin.chapterName ?? "your chapter"}.`;

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">{ROLE_LABELS[admin.role]}</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Welcome, {firstName}
      </h1>
      <p className="mt-2 text-muted">{scope}</p>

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

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Last 14 days */}
        <section className="rounded-[1.5rem] border border-line bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-xl font-extrabold">
              Submissions, last 14 days
            </h2>
            <p className="text-sm font-semibold text-muted">{last14} total</p>
          </div>

          <div className="mt-6 flex h-44 items-end gap-1.5" role="img"
            aria-label={`Bar chart of daily submissions. ${last14} in the last 14 days.`}>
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
                  const chapter = Array.isArray(row.chapters)
                    ? row.chapters[0]
                    : row.chapters;
                  return (
                    <tr key={row.application_code} className="border-b border-line/60 last:border-0">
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