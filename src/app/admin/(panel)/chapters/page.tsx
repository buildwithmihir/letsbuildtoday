import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { randomInt } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, requireAdmin, ROLE_LABELS } from "@/lib/admin";
import { deleteImageByUrl, uploadImage } from "@/lib/storage";
import ChaptersManager, {
  type ChapterActionResult,
  type ChapterRow,
} from "@/components/admin/ChaptersManager";
import AdminAccounts, {
  type AdminActionResult,
  type AdminRow,
  type CreateAdminInput,
} from "@/components/admin/AdminAccounts";

export const metadata: Metadata = { title: "Chapters" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LEVELS = ["state", "district", "city"];
const ROLES = ["super_admin", "national_admin", "state_admin", "chapter_admin"];
// words that must never become a chapter subdomain
const RESERVED = [
  "www", "admin", "api", "app", "mail", "email", "static", "assets", "cdn",
  "dev", "staging", "test", "c", "login", "dashboard", "ftp", "smtp",
];
const PASSWORD_CHARS =
  "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function makePassword(length = 16): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += PASSWORD_CHARS[randomInt(PASSWORD_CHARS.length)];
  }
  return out;
}

const NOT_ALLOWED = "Only a Super Admin can do this.";

export default async function ChaptersPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (admin.role !== "super_admin") {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Chapters</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Chapters and administrators
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin can create chapters and administrator accounts.
        </p>
      </div>
    );
  }

  const supabase = await createClient();

  // ---------- Server action: create or edit a chapter ----------
  async function saveChapter(formData: FormData): Promise<ChapterActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin") return { ok: false, error: NOT_ALLOWED };

    const f = (k: string) => String(formData.get(k) ?? "").trim();
    const id = f("id");
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const name = f("name");
    const state = f("state");
    const city = f("city");
    const tagline = f("tagline");
    const description = f("description");

    if (name.length < 3 || name.length > 80)
      return { ok: false, error: "Enter the chapter name (3 to 80 characters)." };
    if (state.length < 2 || state.length > 60)
      return { ok: false, error: "Enter the state (2 to 60 characters)." };
    if (city.length > 60)
      return { ok: false, error: "The city name is too long." };
    if (tagline.length > 120)
      return { ok: false, error: "The tagline is too long (max 120 characters)." };
    if (description.length > 600)
      return { ok: false, error: "The description is too long (max 600 characters)." };

    const photo = formData.get("logo");
    const newLogo = photo instanceof File && photo.size > 0 ? photo : null;
    const removeLogo = f("remove_logo") === "1";

    const db = await createClient();
    const row: Record<string, unknown> = {
      name,
      state,
      city: city || null,
      tagline: tagline || null,
      description: description || null,
      is_active: f("is_active") === "1",
    };

    let existingLogo: string | null = null;

    if (id) {
      // ---- edit: slug, level and parent stay as they are ----
      const { data: existing } = await db
        .from("chapters")
        .select("level, image_url")
        .eq("id", id)
        .maybeSingle();
      if (!existing) return { ok: false, error: "Chapter not found." };
      if (existing.level === "national") {
        // the national chapter has no state/city
        row.state = null;
        row.city = null;
      }
      if (existing.level === "city" && !city) {
        return { ok: false, error: "Enter the city for a city chapter." };
      }
      existingLogo = existing.image_url;
    } else {
      // ---- create ----
      const slug = f("slug").toLowerCase();
      const level = f("level");
      const parentId = f("parent_id");

      if (slug.length < 2 || slug.length > 30 || !SLUG.test(slug))
        return {
          ok: false,
          error: "The web address can use small letters, numbers and single dashes (2 to 30 characters).",
        };
      if (RESERVED.includes(slug))
        return { ok: false, error: "That web address is reserved. Choose another." };
      if (!LEVELS.includes(level)) return { ok: false, error: "Choose a level." };
      if (level === "city" && !city)
        return { ok: false, error: "Enter the city for a city chapter." };
      if (!UUID.test(parentId)) return { ok: false, error: "Choose the parent chapter." };

      const { data: parent } = await db
        .from("chapters")
        .select("level")
        .eq("id", parentId)
        .maybeSingle();
      if (!parent) return { ok: false, error: "Parent chapter not found." };

      const okParent =
        (level === "state" && parent.level === "national") ||
        (level === "district" && parent.level === "state") ||
        (level === "city" && (parent.level === "state" || parent.level === "district"));
      if (!okParent) {
        return {
          ok: false,
          error:
            level === "state"
              ? "A state chapter must sit under the national chapter."
              : level === "district"
                ? "A district chapter must sit under a state chapter."
                : "A city chapter must sit under a state or district chapter.",
        };
      }

      row.slug = slug;
      row.level = level;
      row.parent_id = parentId;
    }

    let uploadedUrl: string | null = null;
    if (newLogo) {
      const up = await uploadImage(newLogo, "chapters");
      if (!up.ok) return { ok: false, error: up.error };
      uploadedUrl = up.url;
      row.image_url = uploadedUrl;
    } else if (removeLogo && id) {
      row.image_url = null;
    }

    // the database (RLS) allows this only for a Super Admin
    let savedId = id;
    let failed = false;
    let message = "Could not save. Please try again.";

    if (id) {
      const { data, error } = await db
        .from("chapters")
        .update(row)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      failed = !!error || !data;
      if (error) console.error("update chapter failed:", error.message);
    } else {
      const { data, error } = await db
        .from("chapters")
        .insert(row)
        .select("id")
        .single();
      failed = !!error || !data;
      if (data) savedId = data.id;
      if (error) {
        console.error("insert chapter failed:", error.message);
        if (error.code === "23505") {
          message = "That web address is already used by another chapter.";
        }
      }
    }

    if (failed) {
      await deleteImageByUrl(uploadedUrl); // do not leave an orphan file behind
      return { ok: false, error: message };
    }

    if (id && (uploadedUrl || removeLogo)) await deleteImageByUrl(existingLogo);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "chapter.update" : "chapter.create",
      table_name: "chapters",
      record_id: savedId,
      details: { name, active: row.is_active },
    });

    revalidatePath("/admin/chapters");
    revalidatePath("/chapters");
    revalidatePath("/get-involved");
    revalidatePath("/");
    return { ok: true };
  }

  // ---------- Server action: create an administrator ----------
  async function createAdmin(input: CreateAdminInput): Promise<AdminActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin") return { ok: false, error: NOT_ALLOWED };

    const email = String(input?.email ?? "").trim().toLowerCase();
    const fullName = String(input?.fullName ?? "").trim();
    const role = String(input?.role ?? "");
    const chapterRaw = String(input?.chapterId ?? "");

    if (!EMAIL.test(email) || email.length > 254)
      return { ok: false, error: "Enter a valid email address." };
    if (fullName.length < 2 || fullName.length > 120)
      return { ok: false, error: "Enter the name (2 to 120 characters)." };
    if (!ROLES.includes(role)) return { ok: false, error: "Choose a role." };

    const db = await createClient();

    // chapter rules for each role
    let chapterId: string | null = null;
    if (role === "state_admin" || role === "chapter_admin") {
      if (!UUID.test(chapterRaw)) return { ok: false, error: "Choose the chapter." };
      const { data: ch } = await db
        .from("chapters")
        .select("level, is_active")
        .eq("id", chapterRaw)
        .maybeSingle();
      if (!ch || !ch.is_active) return { ok: false, error: "Chapter not found." };
      if (role === "state_admin" && ch.level !== "state")
        return { ok: false, error: "A State Admin must be assigned to a state chapter." };
      if (role === "chapter_admin" && ch.level !== "district" && ch.level !== "city")
        return {
          ok: false,
          error: "A Chapter Admin must be assigned to a district or city chapter.",
        };
      chapterId = chapterRaw;
    }

    const password = makePassword();
    const authDb = createAdminClient();
    const { data: created, error: createError } = await authDb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createError || !created?.user) {
      const exists =
        createError?.code === "email_exists" ||
        /already|registered|exists/i.test(createError?.message ?? "");
      if (!exists) console.error("create user failed:", createError?.message);
      return {
        ok: false,
        error: exists
          ? "An account with this email already exists."
          : "Could not create the account. Please try again.",
      };
    }

    // the profile gives the account its admin role (RLS: Super Admin only)
    const { error: profileError } = await db.from("profiles").insert({
      id: created.user.id,
      full_name: fullName,
      role,
      chapter_id: chapterId,
    });
    if (profileError) {
      console.error("create profile failed:", profileError.message);
      await authDb.auth.admin.deleteUser(created.user.id); // undo, no half-made account
      return { ok: false, error: "Could not create the admin. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "admin.create",
      table_name: "profiles",
      record_id: created.user.id,
      details: { email, role, chapterId },
    });

    revalidatePath("/admin/chapters");
    return { ok: true, password };
  }

  // ---------- Server action: activate / deactivate an administrator ----------
  async function setAdminActive(id: string, active: boolean): Promise<AdminActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin") return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };
    if (id === me.id && active !== true) {
      return { ok: false, error: "You cannot deactivate your own account." };
    }

    const db = await createClient();
    const { data, error } = await db
      .from("profiles")
      .update({ is_active: active === true })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) {
      if (error) console.error("toggle admin failed:", error.message);
      return { ok: false, error: "Could not save. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: active === true ? "admin.activate" : "admin.deactivate",
      table_name: "profiles",
      record_id: id,
    });

    revalidatePath("/admin/chapters");
    return { ok: true };
  }

  // ---------- Server action: give an administrator a new password ----------
  async function resetPassword(id: string): Promise<AdminActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || me.role !== "super_admin") return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data: target } = await db
      .from("profiles")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (!target) return { ok: false, error: "Administrator not found." };

    const password = makePassword();
    const { error } = await createAdminClient().auth.admin.updateUserById(id, {
      password,
    });
    if (error) {
      console.error("reset password failed:", error.message);
      return { ok: false, error: "Could not reset the password. Please try again." };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "admin.reset_password",
      table_name: "profiles",
      record_id: id,
    });

    return { ok: true, password };
  }

  // ---------- Page data ----------
  const { data: chapters } = await supabase
    .from("chapters")
    .select(
      "id, slug, name, level, parent_id, state, city, tagline, description, image_url, is_active"
    )
    .order("name");

  // parents first, children indented below them
  const list = chapters ?? [];
  const byParent = new Map<string | null, typeof list>();
  for (const c of list) {
    const key = c.parent_id ?? null;
    byParent.set(key, [...(byParent.get(key) ?? []), c]);
  }
  const rows: ChapterRow[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const c of byParent.get(parent) ?? []) {
      rows.push({
        id: c.id,
        slug: c.slug,
        name: c.name,
        level: c.level,
        parentId: c.parent_id,
        state: c.state ?? "",
        city: c.city ?? "",
        tagline: c.tagline ?? "",
        description: c.description ?? "",
        imageUrl: c.image_url,
        active: c.is_active,
        depth,
      });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, role, chapter_id, is_active, chapters(name)")
    .order("full_name");

  // emails live in the login system, not in the profiles table
  const { data: users } = await createAdminClient().auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const emailOf = new Map((users?.users ?? []).map((u) => [u.id, u.email ?? ""]));

  const admins: AdminRow[] = (profiles ?? []).map((p) => {
    const ch = Array.isArray(p.chapters) ? p.chapters[0] : p.chapters;
    return {
      id: p.id,
      name: p.full_name,
      email: emailOf.get(p.id) ?? "",
      role: p.role,
      roleLabel: ROLE_LABELS[p.role as keyof typeof ROLE_LABELS] ?? p.role,
      chapterName: ch?.name ?? "All chapters",
      active: p.is_active,
      isMe: p.id === admin.id,
    };
  });

  const activeChapters = rows
    .filter((c) => c.active)
    .map((c) => ({ id: c.id, name: c.name, level: c.level }));

  return (
    <div className="mx-auto max-w-6xl">
      <p className="eyebrow text-brand">Chapters</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Chapters and administrators
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Create chapters and give each one its own administrators. A State or
        Chapter Admin can only see and manage the data of their own chapter.
      </p>

      <section className="mt-10" aria-labelledby="chapters-title">
        <h2 id="chapters-title" className="font-heading text-2xl font-extrabold">
          All chapters
        </h2>
        <div className="mt-5">
          <ChaptersManager
            chapters={rows}
            rootDomain={process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000"}
            save={saveChapter}
          />
        </div>
      </section>

      <section className="mt-16" aria-labelledby="admins-title">
        <h2 id="admins-title" className="font-heading text-2xl font-extrabold">
          Administrator accounts
        </h2>
        <div className="mt-5">
          <AdminAccounts
            admins={admins}
            chapters={activeChapters}
            create={createAdmin}
            setActive={setAdminActive}
            reset={resetPassword}
          />
        </div>
      </section>
    </div>
  );
}