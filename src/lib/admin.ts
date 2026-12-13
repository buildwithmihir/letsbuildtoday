import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AdminRole =
  | "super_admin"
  | "national_admin"
  | "state_admin"
  | "chapter_admin";

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  national_admin: "National Admin",
  state_admin: "State Admin",
  chapter_admin: "Chapter Admin",
};

export type AdminUser = {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  chapterId: string | null;
  chapterName: string | null;
};

export function isTopAdmin(role: AdminRole): boolean {
  return role === "super_admin" || role === "national_admin";
}

// Who is logged in, and are they an active admin?
// Returns null for anyone else (not logged in, no profile, or deactivated).
export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  const supabase = await createClient();

  // getUser() asks Supabase to verify the login, so a faked cookie does not pass
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, chapter_id, is_active, chapters(name)")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) return null;

  const chapter = Array.isArray(profile.chapters)
    ? profile.chapters[0]
    : profile.chapters;

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile.full_name,
    role: profile.role as AdminRole,
    chapterId: profile.chapter_id,
    chapterName: chapter?.name ?? null,
  };
});

// Call this at the top of EVERY admin page and admin API route.
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login?error=no-access");
  return admin;
}