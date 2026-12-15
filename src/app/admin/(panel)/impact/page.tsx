import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { REF_KEYS, REPORT_KINDS } from "@/lib/impact";
import ImpactManager, {
  type ActionResult,
  type ReportInput,
  type ReportRow,
  type StatInput,
  type StatRow,
} from "@/components/admin/ImpactManager";

export const metadata: Metadata = { title: "Impact" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_ALLOWED = "Only a Super Admin or National Admin can do this.";
const KINDS = REPORT_KINDS.map((k) => k.value as string);
const REFS = REF_KEYS.map((r) => r.value as string);
const FILE_MARKER = "/storage/v1/object/public/reports/";

function revalidateImpact() {
  revalidatePath("/admin/impact");
  revalidatePath("/impact");
  revalidatePath("/");
}

export default async function ImpactAdminPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Impact</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Impact and reports
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can edit the impact numbers and reports.
        </p>
      </div>
    );
  }

  // ---------- Server action: save one statistic ----------
  async function saveStat(input: StatInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const label = String(input?.label ?? "").trim();
    const valueText = String(input?.value ?? "").trim().replace(/,/g, "");
    const note = String(input?.note ?? "").trim();
    const refKey = String(input?.refKey ?? "");
    const orderText = String(input?.order ?? "").trim();

    if (label.length < 2 || label.length > 60)
      return { ok: false, error: "Enter the label (2 to 60 characters)." };
    if (!/^\d{1,10}$/.test(valueText) || Number(valueText) > 1_000_000_000)
      return { ok: false, error: "The number must be a whole number, 0 or more." };
    if (note.length > 160) return { ok: false, error: "The note is too long (max 160)." };
    if (refKey && !REFS.includes(refKey)) return { ok: false, error: "Invalid comparison." };
    if (orderText && !/^\d{1,4}$/.test(orderText))
      return { ok: false, error: "The order must be a number." };

    const db = await createClient();
    const fields: Record<string, unknown> = {
      label,
      value: Number(valueText),
      note: note || null,
      ref_key: refKey || null,
      is_public: input?.isPublic === true,
      updated_by: me.id,
    };
    if (orderText) fields.display_order = Number(orderText);

    if (id) {
      const { data, error } = await db
        .from("impact_stats")
        .update(fields)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update stat failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    } else {
      if (!orderText) {
        const { data: last } = await db
          .from("impact_stats")
          .select("display_order")
          .order("display_order", { ascending: false })
          .limit(1)
          .maybeSingle();
        fields.display_order = (last?.display_order ?? 0) + 1;
      }
      const { error } = await db.from("impact_stats").insert(fields);
      if (error) {
        console.error("insert stat failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "impact.stat_update" : "impact.stat_create",
      table_name: "impact_stats",
      record_id: id || null,
      details: { label, value: Number(valueText) },
    });

    revalidateImpact();
    return { ok: true };
  }

  async function deleteStat(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("impact_stats")
      .delete()
      .eq("id", id)
      .select("label")
      .maybeSingle();
    if (error || !data) return { ok: false, error: "Could not delete. Please try again." };

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "impact.stat_delete",
      table_name: "impact_stats",
      record_id: id,
      details: { label: data.label },
    });

    revalidateImpact();
    return { ok: true };
  }

  // ---------- Server action: save a report or an achievement ----------
  async function saveReport(input: ReportInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const title = String(input?.title ?? "").trim();
    const kind = String(input?.kind ?? "");
    const yearText = String(input?.year ?? "").trim();
    const achievedOn = String(input?.achievedOn ?? "").trim();
    const summary = String(input?.summary ?? "").trim();
    const fileUrl = String(input?.fileUrl ?? "").trim();

    if (title.length < 3 || title.length > 150)
      return { ok: false, error: "Enter the title (3 to 150 characters)." };
    if (!KINDS.includes(kind)) return { ok: false, error: "Choose the type." };
    if (yearText && (!/^\d{4}$/.test(yearText) || Number(yearText) < 2000 || Number(yearText) > 2100))
      return { ok: false, error: "The year is not valid." };
    if (achievedOn && (!/^\d{4}-\d{2}-\d{2}$/.test(achievedOn) || Number.isNaN(Date.parse(achievedOn))))
      return { ok: false, error: "The date is not valid." };
    if (summary.length > 400) return { ok: false, error: "The summary is too long (max 400)." };
    if (fileUrl && (fileUrl.length > 500 || !/^https:\/\/\S+$/.test(fileUrl)))
      return { ok: false, error: "The file link must be a full https address." };

    const db = await createClient();
    const fields = {
      title,
      kind,
      year: yearText ? Number(yearText) : null,
      achieved_on: achievedOn || null,
      summary: summary || null,
      file_url: fileUrl || null,
      is_public: input?.isPublic === true,
    };

    if (id) {
      const { data, error } = await db
        .from("impact_reports")
        .update(fields)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update report failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    } else {
      const { error } = await db.from("impact_reports").insert({ ...fields, created_by: me.id });
      if (error) {
        console.error("insert report failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "impact.report_update" : "impact.report_create",
      table_name: "impact_reports",
      record_id: id || null,
      details: { title, kind },
    });

    revalidateImpact();
    return { ok: true };
  }

  async function deleteReport(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("impact_reports")
      .delete()
      .eq("id", id)
      .select("title, file_url")
      .maybeSingle();
    if (error || !data) return { ok: false, error: "Could not delete. Please try again." };

    // remove the PDF too, if we stored it
    const url = data.file_url ?? "";
    const i = url.indexOf(FILE_MARKER);
    if (i !== -1) {
      const path = url.slice(i + FILE_MARKER.length).split("?")[0];
      if (/^[0-9a-f-]{36}\.pdf$/.test(path)) {
        await createAdminClient().storage.from("reports").remove([path]);
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "impact.report_delete",
      table_name: "impact_reports",
      record_id: id,
      details: { title: data.title },
    });

    revalidateImpact();
    return { ok: true };
  }

  // ---------- Page data ----------
  const supabase = await createClient();
  const count = (table: string) =>
    supabase.from(table).select("id", { count: "exact", head: true });

  const [stats, reports, pr, pv, ps, ideas, chapters, vol, stu, ev] = await Promise.all([
    supabase.from("impact_stats").select("*").order("display_order").order("label"),
    supabase.from("impact_reports").select("*").order("created_at", { ascending: false }),
    count("problems"),
    count("problems").eq("review_status", "verified"),
    count("problems").eq("review_status", "verified").in("progress", ["resolved", "closed"]),
    count("ideas"),
    count("chapters").eq("is_active", true).neq("level", "national"),
    count("applications").eq("form_type", "volunteer").eq("status", "approved"),
    count("applications").eq("form_type", "student").eq("status", "approved"),
    count("events").eq("status", "published"),
  ]);

  const refs: Record<string, number> = {
    problems_reported: pr.count ?? 0,
    problems_verified: pv.count ?? 0,
    problems_resolved: ps.count ?? 0,
    ideas_submitted: ideas.count ?? 0,
    chapters_active: chapters.count ?? 0,
    volunteers_approved: vol.count ?? 0,
    students_approved: stu.count ?? 0,
    events_published: ev.count ?? 0,
  };

  const statRows: StatRow[] = (stats.data ?? []).map((s) => ({
    id: s.id,
    label: s.label,
    value: String(s.value),
    note: s.note ?? "",
    refKey: s.ref_key ?? "",
    order: String(s.display_order),
    isPublic: s.is_public,
  }));

  const reportRows: ReportRow[] = (reports.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    kind: r.kind,
    year: r.year ? String(r.year) : "",
    achievedOn: r.achieved_on ?? "",
    summary: r.summary ?? "",
    fileUrl: r.file_url ?? "",
    isPublic: r.is_public,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Impact</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Impact and reports
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Every number on the Impact page is typed in here by hand, so it only
        shows what your team has checked. Nothing is counted automatically.
      </p>

      <ImpactManager
        stats={statRows}
        reports={reportRows}
        refs={refs}
        refOptions={[...REF_KEYS]}
        kinds={[...REPORT_KINDS]}
        saveStat={saveStat}
        deleteStat={deleteStat}
        saveReport={saveReport}
        deleteReport={deleteReport}
      />
    </div>
  );
}