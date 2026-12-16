import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "System check" };

// refreshed every time the page opens
export const dynamic = "force-dynamic";

type Row = { name: string; ok: boolean; detail: string };

const TABLES = [
  "chapters",
  "profiles",
  "forms_config",
  "applications",
  "people",
  "activity_logs",
  "site_content",
  "referral_codes",
  "email_logs",
  "sectors",
  "problems",
  "problem_files",
  "problem_updates",
  "ideas",
  "idea_files",
  "idea_updates",
  "events",
  "event_updates",
  "event_registrations",
  "gallery_items",
  "gallery_images",
  "impact_stats",
  "impact_reports",
  "announcements",
  "partners",
  "enquiries",
  "newsletter_subscribers",
];

// name -> should the bucket be public?
const BUCKETS: Record<string, boolean> = {
  "site-media": true,
  "problem-uploads": false,
  reports: true,
};

// show the value only where it is not a secret
const ENV: { key: string; show: boolean }[] = [
  { key: "NEXT_PUBLIC_SUPABASE_URL", show: false },
  { key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", show: false },
  { key: "SUPABASE_SECRET_KEY", show: false },
  { key: "RESEND_API_KEY", show: false },
  { key: "EMAIL_FROM", show: true },
  { key: "NEXT_PUBLIC_ROOT_DOMAIN", show: true },
];

async function checkTables(): Promise<Row[]> {
  const db = createAdminClient();
  return Promise.all(
    TABLES.map(async (name): Promise<Row> => {
      try {
        const { count, error } = await db
          .from(name)
          .select("*", { count: "exact", head: true });
        if (error) return { name, ok: false, detail: error.message };
        return { name, ok: true, detail: `${count ?? 0} rows` };
      } catch (e) {
        return { name, ok: false, detail: e instanceof Error ? e.message : "Failed" };
      }
    })
  );
}

async function checkBuckets(): Promise<Row[]> {
  try {
    const { data, error } = await createAdminClient().storage.listBuckets();
    if (error) {
      return Object.keys(BUCKETS).map((name) => ({ name, ok: false, detail: error.message }));
    }
    return Object.entries(BUCKETS).map(([name, wantPublic]): Row => {
      const b = (data ?? []).find((x) => x.name === name);
      if (!b) return { name, ok: false, detail: "Bucket not found (run migrations 007, 009, 014)" };
      if (b.public !== wantPublic) {
        return {
          name,
          ok: false,
          detail: `Should be ${wantPublic ? "public" : "private"}, but it is ${
            b.public ? "public" : "private"
          }`,
        };
      }
      return { name, ok: true, detail: b.public ? "Public" : "Private" };
    });
  } catch (e) {
    return Object.keys(BUCKETS).map((name) => ({
      name,
      ok: false,
      detail: e instanceof Error ? e.message : "Failed",
    }));
  }
}

async function checkData(): Promise<Row[]> {
  const db = createAdminClient();
  const head = { count: "exact" as const, head: true };
  try {
    const [national, supers, sectors, forms] = await Promise.all([
      db.from("chapters").select("id", head).eq("level", "national"),
      db.from("profiles").select("id", head).eq("role", "super_admin").eq("is_active", true),
      db.from("sectors").select("id", head).eq("is_active", true),
      db.from("forms_config").select("id", head).eq("is_open", true),
    ]);
    return [
      {
        name: "National chapter exists",
        ok: (national.count ?? 0) > 0,
        detail: `${national.count ?? 0} found`,
      },
      {
        name: "At least one active Super Admin",
        ok: (supers.count ?? 0) > 0,
        detail: `${supers.count ?? 0} found`,
      },
      {
        name: "Sectors (needed for problems and ideas)",
        ok: (sectors.count ?? 0) > 0,
        detail: `${sectors.count ?? 0} active`,
      },
      {
        name: "Open registration forms",
        ok: true,
        detail: `${forms.count ?? 0} open right now`,
      },
    ];
  } catch (e) {
    return [{ name: "Data checks", ok: false, detail: e instanceof Error ? e.message : "Failed" }];
  }
}

function Badge({ ok }: { ok: boolean }) {
  return (
    <span
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
        ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
      }`}
      aria-label={ok ? "OK" : "Problem"}
    >
      {ok ? "✓" : "✕"}
    </span>
  );
}

function Group({ title, rows }: { title: string; rows: Row[] }) {
  const bad = rows.filter((r) => !r.ok).length;
  return (
    <section className="rounded-[1.5rem] border border-line bg-card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-xl font-extrabold">{title}</h2>
        <p className={`text-sm font-bold ${bad ? "text-red-600" : "text-emerald-700"}`}>
          {bad ? `${bad} problem${bad === 1 ? "" : "s"}` : "All good"}
        </p>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.name} className="flex items-start gap-3 py-2.5">
            <Badge ok={r.ok} />
            <div className="min-w-0 flex-1">
              <p className="break-all text-sm font-bold">{r.name}</p>
              <p className={`break-words text-sm ${r.ok ? "text-muted" : "font-semibold text-red-600"}`}>
                {r.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function HealthPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (admin.role !== "super_admin") {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">System check</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          System check
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin can open the system check.
        </p>
      </div>
    );
  }

  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "";
  const from = process.env.EMAIL_FROM || "";

  const envRows: Row[] = ENV.map(({ key, show }) => {
    const v = process.env[key];
    return {
      name: key,
      ok: Boolean(v),
      detail: v ? (show ? v : "Set") : "Missing",
    };
  });

  const [tables, buckets, data] = await Promise.all([
    checkTables(),
    checkBuckets(),
    checkData(),
  ]);

  const notes: string[] = [];
  if (!root || root.startsWith("localhost")) {
    notes.push(
      "The root domain is a local one. This is fine on your computer. On the live site it must be your real domain (for example yourdomain.in)."
    );
  }
  if (!from || from.includes("onboarding@resend.dev")) {
    notes.push(
      "Emails use the Resend test sender. It can only send to the email address of your own Resend account. Verify your domain in Resend and set EMAIL_FROM before launch."
    );
  }
  if (!process.env.RESEND_API_KEY) {
    notes.push("RESEND_API_KEY is missing, so emails are skipped (see Email log).");
  }

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">System check</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Is everything connected?
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Checks the settings, the database tables and the file storage. Secret
        values are never shown here. Reload the page after you fix something.
      </p>

      {notes.length > 0 && (
        <ul className="mt-6 space-y-2">
          {notes.map((n) => (
            <li
              key={n}
              className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
            >
              {n}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Group title="Settings (environment)" rows={envRows} />
        <Group title="File storage" rows={buckets} />
        <Group title="Basic data" rows={data} />
        <Group title="Database tables" rows={tables} />
      </div>
    </div>
  );
}