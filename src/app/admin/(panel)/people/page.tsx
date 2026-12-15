import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { deleteImageByUrl, uploadImage } from "@/lib/storage";
import PeopleManager, {
  type ActionResult,
  type PersonRow,
} from "@/components/admin/PeopleManager";

export const metadata: Metadata = { title: "People" };

const CATEGORIES = [
  { value: "founder", label: "Founder" },
  { value: "national_leadership", label: "National leadership" },
  { value: "state_head", label: "State head" },
  { value: "district_head", label: "District head" },
  { value: "city_head", label: "City head" },
  { value: "advisor", label: "Advisor" },
  { value: "team", label: "Team member" },
  { value: "volunteer", label: "Volunteer (public role)" },
];
const SOCIAL_KEYS = ["linkedin", "instagram", "x", "website"] as const;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Db = Awaited<ReturnType<typeof createClient>>;

// Asks the database itself whether this admin may manage a chapter
// (null = the whole organisation, only top admins).
async function canManage(db: Db, chapterId: string | null): Promise<boolean> {
  const { data } = await db.rpc("can_manage_chapter", { cid: chapterId });
  return data === true;
}

export default async function PeoplePage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const supabase = await createClient();

  // ---------- Server action: add or edit a person ----------
  async function savePerson(formData: FormData): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const f = (k: string) => String(formData.get(k) ?? "").trim();

    const id = f("id");
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const name = f("name");
    const designation = f("designation");
    const category = f("category");
    const bio = f("bio");
    const chapterRaw = f("chapter_id");
    const chapterId = chapterRaw === "" ? null : chapterRaw;

    if (name.length < 2 || name.length > 120)
      return { ok: false, error: "Enter the name (2 to 120 characters)." };
    if (designation.length < 2 || designation.length > 120)
      return { ok: false, error: "Enter the designation (2 to 120 characters)." };
    if (!CATEGORIES.some((c) => c.value === category))
      return { ok: false, error: "Choose a category." };
    if (bio.length > 1000)
      return { ok: false, error: "The bio is too long (max 1000 characters)." };
    if (chapterId !== null && !UUID.test(chapterId))
      return { ok: false, error: "Choose a chapter." };

    const orderRaw = Number.parseInt(f("display_order"), 10);
    const displayOrder = Number.isFinite(orderRaw)
      ? Math.min(9999, Math.max(0, orderRaw))
      : 0;

    const social: Record<string, string> = {};
    for (const key of SOCIAL_KEYS) {
      const v = f(`social_${key}`);
      if (!v) continue;
      if (v.length > 200 || !/^https:\/\/\S+\.\S+$/i.test(v)) {
        return { ok: false, error: "Links must be full addresses starting with https://" };
      }
      social[key] = v;
    }

    const photo = formData.get("photo");
    const newPhoto = photo instanceof File && photo.size > 0 ? photo : null;
    const removePhoto = f("remove_photo") === "1";

    const db = await createClient();

    // permission checks BEFORE anything is uploaded
    let oldPhoto: string | null = null;
    if (id) {
      const { data: existing } = await db
        .from("people")
        .select("chapter_id, photo_url")
        .eq("id", id)
        .maybeSingle();
      if (!existing) return { ok: false, error: "Person not found." };
      if (!(await canManage(db, existing.chapter_id))) {
        return { ok: false, error: "You do not have permission to change this person." };
      }
      oldPhoto = existing.photo_url;
    }
    if (!(await canManage(db, chapterId))) {
      return {
        ok: false,
        error: "You do not have permission to manage people for this chapter.",
      };
    }

    let uploadedUrl: string | null = null;
    if (newPhoto) {
      const up = await uploadImage(newPhoto, "people");
      if (!up.ok) return { ok: false, error: up.error };
      uploadedUrl = up.url;
    }

    const row: Record<string, unknown> = {
      name,
      designation,
      category,
      chapter_id: chapterId,
      bio: bio || null,
      social_links: social,
      display_order: displayOrder,
      is_active: f("is_active") === "1",
    };
    if (uploadedUrl) row.photo_url = uploadedUrl;
    else if (removePhoto) row.photo_url = null;

    // the database (RLS) checks the permission once more
    let savedId = id;
    let failed = false;
    if (id) {
      const { data, error } = await db
        .from("people")
        .update(row)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      failed = !!error || !data;
      if (error) console.error("update person failed:", error.message);
    } else {
      const { data, error } = await db
        .from("people")
        .insert(row)
        .select("id")
        .single();
      failed = !!error || !data;
      if (data) savedId = data.id;
      if (error) console.error("insert person failed:", error.message);
    }

    if (failed) {
      await deleteImageByUrl(uploadedUrl); // do not leave an orphan file behind
      return { ok: false, error: "Could not save. Please try again." };
    }

    if (id && (uploadedUrl || removePhoto)) await deleteImageByUrl(oldPhoto);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "person.update" : "person.create",
      table_name: "people",
      record_id: savedId,
      details: { name, category },
    });

    revalidatePath("/admin/people");
    revalidatePath("/about");
    return { ok: true };
  }

  // ---------- Server action: show or hide on the website ----------
  async function setPersonActive(id: string, active: boolean): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("people")
      .update({ is_active: active === true })
      .eq("id", id)
      .select("id, name")
      .maybeSingle();

    if (error) {
      console.error("toggle person failed:", error.message);
      return { ok: false, error: "Could not save. Please try again." };
    }
    if (!data) {
      return { ok: false, error: "Person not found, or you do not have permission." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: active === true ? "person.show" : "person.hide",
      table_name: "people",
      record_id: id,
      details: { name: data.name },
    });

    revalidatePath("/admin/people");
    revalidatePath("/about");
    return { ok: true };
  }

  // ---------- Server action: delete a person ----------
  async function removePerson(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data: existing } = await db
      .from("people")
      .select("name, chapter_id, photo_url")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return { ok: false, error: "Person not found." };
    if (!(await canManage(db, existing.chapter_id))) {
      return { ok: false, error: "You do not have permission to delete this person." };
    }

    const { data, error } = await db
      .from("people")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("delete person failed:", error.message);
      return { ok: false, error: "Could not delete. Please try again." };
    }

    await deleteImageByUrl(existing.photo_url);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "person.delete",
      table_name: "people",
      record_id: id,
      details: { name: existing.name },
    });

    revalidatePath("/admin/people");
    revalidatePath("/about");
    return { ok: true };
  }

  // ---------- Page data ----------
  const top = isTopAdmin(admin.role);

  const { data: chapters } = await supabase
    .from("chapters")
    .select("id, name, parent_id")
    .eq("is_active", true)
    .order("name");

  const manageable = (chapters ?? []).filter(
    (c) => top || c.id === admin.chapterId || c.parent_id === admin.chapterId
  );
  const manageableIds = new Set(manageable.map((c) => c.id));

  const { data: people } = await supabase
    .from("people")
    .select(
      "id, name, designation, category, chapter_id, photo_url, bio, social_links, display_order, is_active, chapters(name)"
    )
    .order("display_order")
    .order("name")
    .limit(1000);

  // show only people this admin may manage
  const rows: PersonRow[] = (people ?? [])
    .filter((p) => (p.chapter_id ? manageableIds.has(p.chapter_id) : top))
    .map((p) => {
      const ch = Array.isArray(p.chapters) ? p.chapters[0] : p.chapters;
      return {
        id: p.id,
        name: p.name,
        designation: p.designation,
        category: p.category,
        chapterId: p.chapter_id,
        chapterName: ch?.name ?? "National",
        photoUrl: p.photo_url,
        bio: p.bio ?? "",
        social: (p.social_links ?? {}) as Record<string, string>,
        order: p.display_order,
        active: p.is_active,
      };
    });

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">People</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Leadership and team
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Everyone shown on the website is managed here: founders, leadership,
        chapter heads, advisors and team members. Changes go live immediately.
        Lower display numbers appear first.
      </p>

      <div className="mt-10">
        <PeopleManager
          people={rows}
          chapters={manageable.map((c) => ({ id: c.id, name: c.name }))}
          categories={CATEGORIES}
          canNational={top}
          save={savePerson}
          setActive={setPersonActive}
          remove={removePerson}
        />
      </div>
    </div>
  );
}