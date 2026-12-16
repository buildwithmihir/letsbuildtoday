import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, requireAdmin } from "@/lib/admin";
import PrivacyTool, {
  type DeleteResult,
  type ExportResult,
  type Summary,
} from "@/components/admin/PrivacyTool";

export const metadata: Metadata = { title: "Data requests" };
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUCKET = "problem-uploads";
const NOT_ALLOWED = "Only a Super Admin can do this.";

// every place where an email address is stored (all saved in lower case)
const SOURCES = [
  {
    key: "applications",
    label: "Applications",
    table: "applications",
    col: "email",
  },
  {
    key: "problems",
    label: "Problems reported",
    table: "problems",
    col: "reporter_email",
  },
  {
    key: "ideas",
    label: "Ideas shared",
    table: "ideas",
    col: "submitter_email",
  },
  {
    key: "enquiries",
    label: "Contact messages",
    table: "enquiries",
    col: "email",
  },
  {
    key: "registrations",
    label: "Event registrations",
    table: "event_registrations",
    col: "email",
  },
  {
    key: "newsletter",
    label: "Newsletter subscription",
    table: "newsletter_subscribers",
    col: "email",
  },
  {
    key: "emails",
    label: "Email log entries",
    table: "email_logs",
    col: "to_email",
  },
] as const;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

const clean = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

export default async function PrivacyPage({ searchParams }: Props) {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (admin.role !== "super_admin") {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Data requests</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Data requests
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin can open this page.
        </p>
      </div>
    );
  }

  // ---------- Server action: a copy of everything for one email ----------
  async function exportData(emailIn: string): Promise<ExportResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin")
      return { ok: false, error: NOT_ALLOWED };
    const email = clean(emailIn);
    if (!EMAIL.test(email) || email.length > 254) {
      return { ok: false, error: "Enter a valid email address." };
    }

    const db = createAdminClient();
    const out: Record<string, unknown> = {
      email,
      exported_at: new Date().toISOString(),
    };
    for (const s of SOURCES) {
      const { data, error } = await db
        .from(s.table)
        .select("*")
        .eq(s.col, email)
        .limit(1000);
      if (error) {
        console.error("privacy export failed:", error.message);
        return {
          ok: false,
          error: "Could not read the data. Please try again.",
        };
      }
      // the unsubscribe token is a secret, so it is not handed out
      out[s.key] = (data ?? []).map((row: Record<string, unknown>) => {
        const { token: _token, ...rest } = row;
        void _token;
        return rest;
      });
    }

    const hash = createHash("sha256").update(email).digest("hex").slice(0, 12);
    const ud = await createClient();
    await ud.from("activity_logs").insert({
      actor_id: me.id,
      action: "privacy.export",
      details: { email_hash: hash },
    });

    return {
      ok: true,
      json: JSON.stringify(out, null, 2),
      filename: `data-export-${hash}.json`,
    };
  }

  // ---------- Server action: delete everything for one email ----------
  async function deleteAll(emailIn: string): Promise<DeleteResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin")
      return { ok: false, error: NOT_ALLOWED };
    const email = clean(emailIn);
    if (!EMAIL.test(email) || email.length > 254) {
      return { ok: false, error: "Enter a valid email address." };
    }

    const db = createAdminClient();

    // 1) the files of their problems and ideas
    const [pr, id] = await Promise.all([
      db.from("problems").select("id").eq("reporter_email", email),
      db.from("ideas").select("id").eq("submitter_email", email),
    ]);
    const problemIds = (pr.data ?? []).map((r) => r.id);
    const ideaIds = (id.data ?? []).map((r) => r.id);

    const paths: string[] = [];
    if (problemIds.length > 0) {
      const { data } = await db
        .from("problem_files")
        .select("path")
        .in("problem_id", problemIds);
      paths.push(...(data ?? []).map((f) => f.path));
    }
    if (ideaIds.length > 0) {
      const { data } = await db
        .from("idea_files")
        .select("path")
        .in("idea_id", ideaIds);
      paths.push(...(data ?? []).map((f) => f.path));
    }
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await db.storage
        .from(BUCKET)
        .remove(paths.slice(i, i + 100));
      if (error) {
        console.error("privacy file delete failed:", error.message);
        return {
          ok: false,
          error:
            "Could not delete the attached files. Nothing else was deleted.",
        };
      }
    }

    // 2) the records (ideas before problems)
    const order = [
      "emails",
      "registrations",
      "applications",
      "enquiries",
      "newsletter",
      "ideas",
      "problems",
    ];
    const deleted: Record<string, number> = {};
    for (const key of order) {
      const s = SOURCES.find((x) => x.key === key)!;
      const { count, error } = await db
        .from(s.table)
        .delete({ count: "exact" })
        .eq(s.col, email);
      if (error) {
        console.error("privacy delete failed:", s.table, error.message);
        return {
          ok: false,
          error: `Stopped while deleting "${s.label}". Run it again to finish.`,
          deleted,
        };
      }
      deleted[s.label] = count ?? 0;
    }

    // 3) a note in the activity log (a short fingerprint, never the email itself)
    const hash = createHash("sha256").update(email).digest("hex").slice(0, 12);
    const ud = await createClient();
    await ud.from("activity_logs").insert({
      actor_id: me.id,
      action: "privacy.delete",
      details: { email_hash: hash, deleted, files: paths.length },
    });

    revalidatePath("/problems");
    revalidatePath("/ideas");
    revalidatePath("/admin/privacy");
    return { ok: true, deleted };
  }

  // ---------- Page data ----------
  const sp = await searchParams;
  const raw = one(sp.email).trim().toLowerCase().slice(0, 254);
  const valid = EMAIL.test(raw);

  let summary: Summary[] = [];
  if (valid) {
    const db = createAdminClient();
    summary = await Promise.all(
      SOURCES.map(async (s): Promise<Summary> => {
        const { count } = await db
          .from(s.table)
          .select("id", { count: "exact", head: true })
          .eq(s.col, raw);
        return { key: s.key, label: s.label, n: count ?? 0 };
      }),
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <p className="eyebrow text-brand">Data requests</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Show or delete a person&rsquo;s data
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Our Privacy Policy tells people they can ask to see or delete what we
        hold about them. Use this page when someone writes to us. Check that the
        request really comes from that person before you act.
      </p>

      <form method="get" className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="email" className="sr-only">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            defaultValue={raw}
            placeholder="Email address of the person"
            className="w-full rounded-xl border border-line bg-card px-4 py-3 text-[15px] outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
        >
          Look up
        </button>
      </form>

      {raw && !valid && (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-600">
          That is not a valid email address.
        </p>
      )}

      {valid && (
        <PrivacyTool
          key={raw}
          email={raw}
          summary={summary}
          exportData={exportData}
          deleteAll={deleteAll}
        />
      )}
    </div>
  );
}
