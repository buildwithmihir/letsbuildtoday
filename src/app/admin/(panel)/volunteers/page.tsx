import type { Metadata } from "next";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, isTopAdmin, requireAdmin } from "@/lib/admin";
import ScannerAccounts, {
  type ScannerResult,
  type ScannerRow,
} from "@/components/admin/ScannerAccounts";

export const metadata: Metadata = { title: "Volunteer scanners" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOT_ALLOWED = "Only a Super Admin or National Admin can do this.";
const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function makePassword(length = 14): string {
  let out = "";
  for (let i = 0; i < length; i++)
    out += PASSWORD_CHARS[randomInt(PASSWORD_CHARS.length)];
  return out;
}

export default async function VolunteersPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  if (!isTopAdmin(admin.role)) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow text-brand">Volunteer scanners</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Volunteer scanners
        </h1>
        <p className="mt-6 rounded-[1.5rem] border border-dashed border-line bg-card/60 px-6 py-12 text-center text-muted">
          Only a Super Admin or National Admin can manage volunteer scanners.
        </p>
      </div>
    );
  }

  // ---------- Server action: create a scanner account ----------
  async function createScanner(input: {
    fullName: string;
    email: string;
  }): Promise<ScannerResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };

    const fullName = String(input?.fullName ?? "").trim();
    const email = String(input?.email ?? "")
      .trim()
      .toLowerCase();
    if (fullName.length < 2 || fullName.length > 120)
      return { ok: false, error: "Enter the name (2 to 120 characters)." };
    if (!EMAIL.test(email) || email.length > 254)
      return { ok: false, error: "Enter a valid email address." };

    const password = makePassword();
    const authDb = createAdminClient();
    const { data: created, error: createError } =
      await authDb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
    if (createError || !created?.user) {
      const exists =
        createError?.code === "email_exists" ||
        /already|registered|exists/i.test(createError?.message ?? "");
      if (!exists)
        console.error("create scanner failed:", createError?.message);
      return {
        ok: false,
        error: exists
          ? "An account with this email already exists."
          : "Could not create the account. Please try again.",
      };
    }

    const { error: rowError } = await authDb.from("scanner_accounts").insert({
      id: created.user.id,
      full_name: fullName,
      created_by: me.id,
    });
    if (rowError) {
      console.error("create scanner row failed:", rowError.message);
      await authDb.auth.admin.deleteUser(created.user.id); // undo, no half-made account
      return {
        ok: false,
        error: "Could not create the scanner. Did you run migration 016?",
      };
    }

    const db = await createClient();
    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "scanner.create",
      table_name: "scanner_accounts",
      record_id: created.user.id,
      details: { email },
    });

    revalidatePath("/admin/volunteers");
    return { ok: true, password };
  }

  // ---------- Server action: activate / deactivate ----------
  async function setScannerActive(
    id: string,
    active: boolean,
  ): Promise<ScannerResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const { data, error } = await createAdminClient()
      .from("scanner_accounts")
      .update({ is_active: active === true })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data)
      return { ok: false, error: "Could not save. Please try again." };

    const db = await createClient();
    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: active === true ? "scanner.activate" : "scanner.deactivate",
      table_name: "scanner_accounts",
      record_id: id,
    });

    revalidatePath("/admin/volunteers");
    return { ok: true };
  }

  // ---------- Server action: a new password ----------
  async function resetScannerPassword(id: string): Promise<ScannerResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !isTopAdmin(me.role)) return { ok: false, error: NOT_ALLOWED };
    if (!UUID.test(String(id))) return { ok: false, error: "Invalid request." };

    const authDb = createAdminClient();
    const { data: target } = await authDb
      .from("scanner_accounts")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (!target) return { ok: false, error: "Scanner not found." };

    const password = makePassword();
    const { error } = await authDb.auth.admin.updateUserById(id, { password });
    if (error) {
      console.error("reset scanner password failed:", error.message);
      return {
        ok: false,
        error: "Could not reset the password. Please try again.",
      };
    }

    const db = await createClient();
    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "scanner.reset_password",
      table_name: "scanner_accounts",
      record_id: id,
    });
    return { ok: true, password };
  }

  // ---------- Page data ----------
  const authDb = createAdminClient();
  const { data: list } = await authDb
    .from("scanner_accounts")
    .select("id, full_name, is_active")
    .order("full_name");

  // emails live in the login system
  const { data: users } = await authDb.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const emailOf = new Map(
    (users?.users ?? []).map((u) => [u.id, u.email ?? ""]),
  );

  const rows: ScannerRow[] = (list ?? []).map((s) => ({
    id: s.id,
    name: s.full_name,
    email: emailOf.get(s.id) ?? "",
    active: s.is_active,
  }));

  return (
    <div className="mx-auto max-w-4xl">
      <p className="eyebrow text-brand">Events</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Volunteer scanners
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Create accounts for the volunteers who check people in at the entrance.
        They sign in at <strong>/admin/login</strong> and land directly on the
        scan page. You can also open it yourself:{" "}
        <Link
          href="/admin/scan"
          className="font-bold text-brand underline-offset-4 hover:underline"
        >
          Scan entry passes
        </Link>
        .
      </p>

      <ScannerAccounts
        rows={rows}
        create={createScanner}
        setActive={setScannerActive}
        reset={resetScannerPassword}
      />
    </div>
  );
}
