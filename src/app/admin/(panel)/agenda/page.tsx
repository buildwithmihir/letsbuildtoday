import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { ICON_OPTIONS } from "@/components/agenda/SectorIcon";
import SectorsManager, {
  type ActionResult,
  type SaveInput,
  type SectorRow,
} from "@/components/admin/SectorsManager";

export const metadata: Metadata = { title: "Development agenda" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ICONS = ICON_OPTIONS.map((o) => o.value as string);
const NOT_ALLOWED = "Only a Super Admin or National Admin can do this.";

const lines = (text: string) =>
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// returns an error message, or null when the text is fine
function checkLines(label: string, text: string, pairs: boolean): string | null {
  const list = lines(text);
  if (list.length > 8) return `"${label}" can have at most 8 lines.`;
  for (const l of list) {
    if (l.length > 240) return `Each line in "${label}" must be under 240 characters.`;
    if (pairs && !/^.+: https:\/\/\S+$/.test(l)) {
      return `Each line in "${label}" must look like: Title: https://address`;
    }
  }
  return null;
}

function revalidate(slug?: string) {
  revalidatePath("/admin/agenda");
  revalidatePath("/agenda");
  if (slug) revalidatePath(`/agenda/${slug}`);
  revalidatePath("/submit-problem");
  revalidatePath("/submit-idea");
  revalidatePath("/problems");
  revalidatePath("/ideas");
}

export default async function AgendaAdminPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Development agenda</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Sectors
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can edit the development agenda.
        </p>
      </div>
    );
  }

  // ---------- Server action: create or edit a sector ----------
  async function saveSector(input: SaveInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const name = String(input?.name ?? "").trim();
    const description = String(input?.description ?? "").trim();
    const intro = String(input?.intro ?? "").trim();
    const why = String(input?.why ?? "").trim();
    const challenges = String(input?.challenges ?? "").trim();
    const priorities = String(input?.priorities ?? "").trim();
    const resources = String(input?.resources ?? "").trim();
    const icon = String(input?.icon ?? "");

    if (name.length < 2 || name.length > 60)
      return { ok: false, error: "Enter the name (2 to 60 characters)." };
    if (description.length > 160)
      return { ok: false, error: "The short description is too long (max 160)." };
    if (intro.length > 600) return { ok: false, error: "The introduction is too long (max 600)." };
    if (why.length > 800) return { ok: false, error: "\"Why it matters\" is too long (max 800)." };
    if (!ICONS.includes(icon)) return { ok: false, error: "Choose an icon." };

    const problem =
      checkLines("Major challenges", challenges, false) ??
      checkLines("Key priorities", priorities, false) ??
      checkLines("Reports and resources", resources, true);
    if (problem) return { ok: false, error: problem };

    const db = await createClient();
    const fields = {
      name,
      description: description || null,
      intro: intro || null,
      why_it_matters: why || null,
      challenges: challenges || null,
      priorities: priorities || null,
      resources: resources || null,
      icon,
      is_active: input.active === true,
    };

    let slug = "";
    if (id) {
      // the web address (slug) never changes once it exists
      const { data, error } = await db
        .from("sectors")
        .update(fields)
        .eq("id", id)
        .select("slug")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update sector failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
      slug = data.slug;
    } else {
      slug = String(input?.slug ?? "").trim().toLowerCase();
      if (slug.length < 2 || slug.length > 40 || !SLUG.test(slug)) {
        return {
          ok: false,
          error: "The web address can use small letters, numbers and single dashes (2 to 40 characters).",
        };
      }
      const { data: last } = await db
        .from("sectors")
        .select("display_order")
        .order("display_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await db
        .from("sectors")
        .insert({ ...fields, slug, display_order: (last?.display_order ?? 0) + 1 });
      if (error) {
        if (error.code === "23505") {
          return { ok: false, error: "That web address is already used by another sector." };
        }
        console.error("insert sector failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "sector.update" : "sector.create",
      table_name: "sectors",
      record_id: slug,
      details: { name, active: fields.is_active },
    });

    revalidate(slug);
    return { ok: true };
  }

  // ---------- Server action: move a sector up or down ----------
  async function moveSector(id: string, direction: "up" | "down"): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id)) || (direction !== "up" && direction !== "down")) {
      return { ok: false, error: "Invalid request." };
    }

    const db = await createClient();
    const { data } = await db
      .from("sectors")
      .select("id, display_order")
      .order("display_order")
      .order("name");
    const list = data ?? [];
    const i = list.findIndex((s) => s.id === id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return { ok: true }; // nothing to move

    [list[i], list[j]] = [list[j], list[i]];

    // renumber 1..n so the order never gets two equal numbers
    const results = await Promise.all(
      list.map((s, idx) =>
        s.display_order === idx + 1
          ? Promise.resolve({ error: null })
          : db.from("sectors").update({ display_order: idx + 1 }).eq("id", s.id)
      )
    );
    if (results.some((r) => r.error)) {
      return { ok: false, error: "Could not save the new order. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "sector.reorder",
      table_name: "sectors",
      record_id: id,
      details: { direction },
    });

    revalidate();
    return { ok: true };
  }

  // ---------- Server action: delete a sector (only if nothing uses it) ----------
  async function deleteSector(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("sectors")
      .delete()
      .eq("id", id)
      .select("slug, name")
      .maybeSingle();

    if (error) {
      if (error.code === "23503") {
        return {
          ok: false,
          error:
            "This sector is used by problems or ideas, so it cannot be deleted. Hide it instead.",
        };
      }
      console.error("delete sector failed:", error.message);
      return { ok: false, error: "Could not delete. Please try again." };
    }
    if (!data) return { ok: false, error: "Sector not found." };

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "sector.delete",
      table_name: "sectors",
      record_id: data.slug,
      details: { name: data.name },
    });

    revalidate(data.slug);
    return { ok: true };
  }

  // ---------- Page data ----------
  const supabase = await createClient();
  const { data } = await supabase
    .from("sectors")
    .select(
      "id, slug, name, description, icon, intro, why_it_matters, challenges, priorities, resources, is_active, display_order"
    )
    .order("display_order")
    .order("name");

  const rows: SectorRow[] = (data ?? []).map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    description: s.description ?? "",
    icon: s.icon,
    intro: s.intro ?? "",
    why: s.why_it_matters ?? "",
    challenges: s.challenges ?? "",
    priorities: s.priorities ?? "",
    resources: s.resources ?? "",
    active: s.is_active,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Development agenda</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Sectors
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        These are the areas shown on the Development Agenda page and used as
        categories for problems and ideas. Change their order, edit the text on
        each sector&rsquo;s page, or hide one you do not need.
      </p>

      <div className="mt-10">
        <SectorsManager
          sectors={rows}
          icons={[...ICON_OPTIONS]}
          save={saveSector}
          move={moveSector}
          remove={deleteSector}
        />
      </div>
    </div>
  );
}