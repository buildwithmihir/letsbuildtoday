import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdmin } from "@/lib/admin";

export type Checker = { id: string; name: string; kind: "scanner" | "admin" };

// Who may scan entry passes: any active admin, or an active volunteer scanner
// account. Returns null for everyone else.
export const getChecker = cache(async (): Promise<Checker | null> => {
  const admin = await getAdmin();
  if (admin) return { id: admin.id, name: admin.fullName, kind: "admin" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await createAdminClient()
    .from("scanner_accounts")
    .select("full_name, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!data || !data.is_active) return null;

  return { id: user.id, name: data.full_name, kind: "scanner" };
});
