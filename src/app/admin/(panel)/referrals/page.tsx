import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import ReferralManager, {
  type ActionResult,
  type CreateInput,
  type ReferralRow,
} from "@/components/admin/ReferralManager";

export const metadata: Metadata = { title: "Referral codes" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReferralsPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const supabase = await createClient();

  // ---- Server action: create a code ----
  async function createCode(
    input: CreateInput
  ): Promise<ActionResult & { code?: string }> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const name = String(input?.name ?? "").trim();
    const chapterId = String(input?.chapterId ?? "");
    const code = String(input?.code ?? "").trim().toUpperCase();

    if (name.length < 2 || name.length > 80) {
      return { ok: false, error: "Enter the ambassador's name (2 to 80 characters)." };
    }
    if (!UUID.test(chapterId)) return { ok: false, error: "Choose a chapter." };
    if (code && !/^[A-Z0-9-]{4,20}$/.test(code)) {
      return {
        ok: false,
        error: "A custom code can use letters, numbers and dashes only (4 to 20 characters).",
      };
    }

    const row: Record<string, unknown> = {
      ambassador_name: name,
      chapter_id: chapterId,
      created_by: me.id,
    };
    if (code) row.code = code; // otherwise the database makes one

    const db = await createClient();
    const { data, error } = await db
      .from("referral_codes")
      .insert(row)
      .select("code")
      .single();

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "That code is already taken. Try another one." };
      }
      if (error.code === "42501") {
        return { ok: false, error: "You do not have permission for this chapter." };
      }
      console.error("create referral failed:", error.message);
      return { ok: false, error: "Could not create the code. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "referral.create",
      table_name: "referral_codes",
      record_id: data.code,
      details: { ambassador: name, chapterId },
    });

    revalidatePath("/admin/referrals");
    return { ok: true, code: data.code };
  }

  // ---- Server action: turn a code on or off ----
  async function setActive(id: string, active: boolean): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("referral_codes")
      .update({ is_active: active === true })
      .eq("id", id)
      .select("code")
      .maybeSingle();

    if (error) {
      console.error("toggle referral failed:", error.message);
      return { ok: false, error: "Could not save. Please try again." };
    }
    if (!data) {
      return { ok: false, error: "Code not found, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: active === true ? "referral.activate" : "referral.deactivate",
      table_name: "referral_codes",
      record_id: data.code,
    });

    revalidatePath("/admin/referrals");
    return { ok: true };
  }

  // ---- chapters this admin may create codes for ----
  const { data: chapters } = await supabase
    .from("chapters")
    .select("id, name, level, parent_id")
    .eq("is_active", true)
    .neq("level", "national")
    .order("name");

  const manageable = (chapters ?? []).filter(
    (c) =>
      isTopAdmin(admin.role) ||
      c.id === admin.chapterId ||
      c.parent_id === admin.chapterId
  );
  const ids = manageable.map((c) => c.id);

  const { data: codes } = ids.length
    ? await supabase
        .from("referral_codes")
        .select("id, code, ambassador_name, is_active, created_at, chapters(name)")
        .in("chapter_id", ids)
        .order("created_at", { ascending: false })
        .limit(500)
    : { data: [] };

  // how many registrations came through each code
  const list = codes ?? [];
  const { data: used } = list.length
    ? await supabase
        .from("applications")
        .select("referral_code")
        .in(
          "referral_code",
          list.map((c) => c.code)
        )
        .limit(20000)
    : { data: [] };

  const tally = new Map<string, number>();
  for (const r of used ?? []) {
    const k = String(r.referral_code);
    tally.set(k, (tally.get(k) ?? 0) + 1);
  }

  const rows: ReferralRow[] = list.map((c) => {
    const ch = Array.isArray(c.chapters) ? c.chapters[0] : c.chapters;
    return {
      id: c.id,
      code: c.code,
      name: c.ambassador_name,
      chapter: ch?.name ?? "-",
      active: c.is_active,
      registrations: tally.get(c.code) ?? 0,
      createdAt: c.created_at,
    };
  });

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Referral codes</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Campus Ambassador codes
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Create a code for each Campus Ambassador and share it with them. Students
        type it into the &ldquo;CA referred by&rdquo; box when they register, and
        you can see how many registrations each code brought in.
      </p>

      <div className="mt-10">
        <ReferralManager
          chapters={manageable.map((c) => ({ id: c.id, name: c.name }))}
          rows={rows}
          createCode={createCode}
          setActive={setActive}
        />
      </div>
    </div>
  );
}