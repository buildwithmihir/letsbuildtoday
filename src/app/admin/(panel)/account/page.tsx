import type { Metadata } from "next";
import { createClient as createProbe } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin, requireAdmin, ROLE_LABELS } from "@/lib/admin";
import ChangePassword, {
  type AccountResult,
} from "@/components/admin/ChangePassword";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  // every admin page checks again, the layout alone is not enough
  const admin = await requireAdmin();

  // ---------- Server action: change my own password ----------
  async function changePassword(
    current: string,
    next: string
  ): Promise<AccountResult> {
    "use server";

    const me = await getAdmin();
    if (!me || !me.email) return { ok: false, error: "Please sign in again." };

    const currentPassword = String(current ?? "");
    const newPassword = String(next ?? "");

    // the same rules as the form, enforced again here on the server
    if (newPassword.length < 10)
      return { ok: false, error: "The new password must be at least 10 characters." };
    if (newPassword.length > 72)
      return { ok: false, error: "The new password is too long (max 72 characters)." };
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword))
      return { ok: false, error: "Use at least one letter and one number." };
    if (newPassword === currentPassword)
      return { ok: false, error: "The new password must be different from the current one." };

    // Check the current password with a throw-away client, so this
    // does not touch the admin's own login session.
    const probe = createProbe(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );
    const { error: signInError } = await probe.auth.signInWithPassword({
      email: me.email,
      password: currentPassword,
    });
    if (signInError) {
      return { ok: false, error: "Your current password is not correct." };
    }
    // end only the probe's own session
    await probe.auth.signOut({ scope: "local" });

    const { error } = await createAdminClient().auth.admin.updateUserById(me.id, {
      password: newPassword,
    });
    if (error) {
      console.error("change password failed:", error.message);
      return { ok: false, error: "Could not change the password. Please try again." };
    }

    const db = await createClient();
    await db.from("activity_logs").insert({
      actor_id: me.id,
      action: "account.password_change",
      table_name: "profiles",
      record_id: me.id,
    });

    return { ok: true };
  }

  return (
    <div className="mx-auto max-w-2xl">
      <p className="eyebrow text-brand">My account</p>
      <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
        Your account
      </h1>

      <dl className="mt-8 grid gap-4 rounded-[1.5rem] border border-line bg-card p-6 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Name</dt>
          <dd className="mt-1 font-semibold">{admin.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Email</dt>
          <dd className="mt-1 break-all font-semibold">{admin.email}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Role</dt>
          <dd className="mt-1 font-semibold">{ROLE_LABELS[admin.role]}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Chapter</dt>
          <dd className="mt-1 font-semibold">{admin.chapterName ?? "All chapters"}</dd>
        </div>
      </dl>

      <h2 className="mt-12 font-heading text-2xl font-extrabold">Change password</h2>
      <p className="mt-2 text-muted">
        Choose a password only you know. After you change it, you will stay
        signed in here and be signed out on all other devices.
      </p>

      <div className="mt-6">
        <ChangePassword email={admin.email} change={changePassword} />
      </div>
    </div>
  );
}