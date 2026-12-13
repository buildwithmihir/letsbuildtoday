import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { FORM_LABELS, FORM_TYPES, isFormType } from "@/lib/chapter";
import FormSettings, {
  type ActionResult,
  type ChapterForms,
  type SaveFormInput,
} from "@/components/admin/FormSettings";

export const metadata: Metadata = { title: "Form settings" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_MESSAGE = "Registrations are currently closed.";

export default async function FormSettingsPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();
  const supabase = await createClient();

  // Server action: runs on the server, as the logged-in admin.
  async function saveForm(input: SaveFormInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me) return { ok: false, error: "Please sign in again." };

    const chapterId = String(input?.chapterId ?? "");
    const formType = String(input?.formType ?? "");
    const message = String(input?.message ?? "").trim();

    if (!UUID.test(chapterId) || !isFormType(formType)) {
      return { ok: false, error: "Invalid request." };
    }
    if (message.length < 3 || message.length > 200) {
      return { ok: false, error: "The closed message must be 3 to 200 characters." };
    }

    const db = await createClient();
    // RLS only lets an admin change forms of chapters they manage
    const { error } = await db.from("forms_config").upsert(
      {
        chapter_id: chapterId,
        form_type: formType,
        is_open: input.isOpen === true,
        closed_message: message,
      },
      { onConflict: "chapter_id,form_type" }
    );

    if (error) {
      console.error("save form failed:", error.message);
      return {
        ok: false,
        error:
          error.code === "42501"
            ? "You do not have permission to change this form."
            : "Could not save. Please try again.",
      };
    }

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: input.isOpen === true ? "form.open" : "form.close",
      table_name: "forms_config",
      record_id: `${chapterId}:${formType}`,
      details: { formType, isOpen: input.isOpen === true, message },
    });

    revalidatePath("/admin/forms");
    return { ok: true };
  }

  const { data: chapters } = await supabase
    .from("chapters")
    .select("id, name, level, parent_id")
    .eq("is_active", true)
    .neq("level", "national")
    .order("name");

  // chapters this admin may manage (the database enforces it again on save)
  const manageable = (chapters ?? []).filter(
    (c) =>
      isTopAdmin(admin.role) ||
      c.id === admin.chapterId ||
      c.parent_id === admin.chapterId
  );
  const ids = manageable.map((c) => c.id);

  const { data: configs } = ids.length
    ? await supabase
        .from("forms_config")
        .select("chapter_id, form_type, is_open, closed_message")
        .in("chapter_id", ids)
    : { data: [] };

  const order = ["student", "volunteer", "ambassador"];
  const items: ChapterForms[] = manageable.map((c) => ({
    chapterId: c.id,
    chapterName: c.name,
    forms: [...FORM_TYPES]
      .sort((a, b) => order.indexOf(a) - order.indexOf(b))
      .map((type) => {
        const cfg = (configs ?? []).find(
          (x) => x.chapter_id === c.id && x.form_type === type
        );
        return {
          formType: type,
          label: FORM_LABELS[type],
          isOpen: cfg?.is_open ?? false,
          message: cfg?.closed_message ?? DEFAULT_MESSAGE,
        };
      }),
  }));

  return (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow text-brand">Form settings</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Open or close registrations
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Turn each form on or off for a chapter. When a form is closed, visitors
        see the message you write instead of the form. Changes go live on the
        website immediately.
      </p>

      <div className="mt-10">
        <FormSettings items={items} save={saveForm} />
      </div>
    </div>
  );
}