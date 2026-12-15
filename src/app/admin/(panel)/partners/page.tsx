import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import { deleteImageByUrl } from "@/lib/storage";
import { PARTNER_CATEGORIES } from "@/lib/contact";
import PartnersManager, {
  type ActionResult,
  type PartnerInput,
  type PartnerRow,
} from "@/components/admin/PartnersManager";

export const metadata: Metadata = { title: "Partners" };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CATS = PARTNER_CATEGORIES.map((c) => c.value as string);
const NOT_ALLOWED = "Only a Super Admin or National Admin can do this.";

// logos must be files we uploaded ourselves
const IMAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-media/`;
const IMAGE_PATH = /^[a-z0-9-]+\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

function revalidatePartners() {
  revalidatePath("/admin/partners");
  revalidatePath("/partners");
  revalidatePath("/");
}

export default async function PartnersAdminPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Partners</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Partners
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can manage partners.
        </p>
      </div>
    );
  }

  // ---------- Server action: save a partner ----------
  async function savePartner(input: PartnerInput): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const id = input?.id ? String(input.id) : "";
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };

    const name = String(input?.name ?? "").trim();
    const category = String(input?.category ?? "");
    const description = String(input?.description ?? "").trim();
    const logoUrl = String(input?.logoUrl ?? "").trim();
    const websiteUrl = String(input?.websiteUrl ?? "").trim();
    const orderText = String(input?.order ?? "").trim();

    if (name.length < 2 || name.length > 100)
      return { ok: false, error: "Enter the name (2 to 100 characters)." };
    if (!CATS.includes(category)) return { ok: false, error: "Choose a category." };
    if (description.length > 300)
      return { ok: false, error: "The description is too long (max 300)." };
    if (websiteUrl && (websiteUrl.length > 300 || !/^https:\/\/[^\s"'<>]+$/.test(websiteUrl)))
      return { ok: false, error: "The website must be a full https address." };
    if (
      logoUrl &&
      (logoUrl.length > 500 ||
        !logoUrl.startsWith(IMAGE_PREFIX) ||
        !IMAGE_PATH.test(logoUrl.slice(IMAGE_PREFIX.length)))
    )
      return { ok: false, error: "The logo is not valid. Please upload it again." };
    if (orderText && !/^\d{1,4}$/.test(orderText))
      return { ok: false, error: "The order must be a number." };

    const db = await createClient();
    const fields: Record<string, unknown> = {
      name,
      category,
      description: description || null,
      logo_url: logoUrl || null,
      website_url: websiteUrl || null,
      is_active: input?.active === true,
    };
    if (orderText) fields.display_order = Number(orderText);

    let oldLogo: string | null = null;

    if (id) {
      const { data: existing } = await db.from("partners").select("logo_url").eq("id", id).maybeSingle();
      oldLogo = existing?.logo_url ?? null;

      const { data, error } = await db
        .from("partners")
        .update(fields)
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        if (error) console.error("update partner failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    } else {
      if (!orderText) {
        const { data: last } = await db
          .from("partners")
          .select("display_order")
          .order("display_order", { ascending: false })
          .limit(1)
          .maybeSingle();
        fields.display_order = (last?.display_order ?? 0) + 1;
      }
      const { error } = await db.from("partners").insert(fields);
      if (error) {
        console.error("insert partner failed:", error.message);
        return { ok: false, error: "Could not save. Please try again." };
      }
    }

    // the old logo file is removed when it was replaced or taken out
    if (oldLogo && oldLogo !== (logoUrl || null)) await deleteImageByUrl(oldLogo);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: id ? "partner.update" : "partner.create",
      table_name: "partners",
      record_id: id || null,
      details: { name, active: input?.active === true },
    });

    revalidatePartners();
    return { ok: true };
  }

  async function deletePartner(id: string): Promise<ActionResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const db = await createClient();
    const { data, error } = await db
      .from("partners")
      .delete()
      .eq("id", id)
      .select("name, logo_url")
      .maybeSingle();
    if (error || !data) return { ok: false, error: "Could not delete. Please try again." };

    await deleteImageByUrl(data.logo_url);

    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "partner.delete",
      table_name: "partners",
      record_id: id,
      details: { name: data.name },
    });

    revalidatePartners();
    return { ok: true };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("partners")
    .select("id, name, category, description, logo_url, website_url, display_order, is_active")
    .order("display_order")
    .order("name");

  const rows: PartnerRow[] = (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description ?? "",
    logoUrl: p.logo_url ?? "",
    websiteUrl: p.website_url ?? "",
    order: String(p.display_order),
    active: p.is_active,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow text-brand">Partners</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Partners and supporters
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Add only organisations that have confirmed their partnership with you.
        They appear on the Partners page grouped by category.
      </p>

      <PartnersManager
        rows={rows}
        categories={[...PARTNER_CATEGORIES]}
        save={savePartner}
        remove={deletePartner}
      />
    </div>
  );
}