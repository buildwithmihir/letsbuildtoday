import "server-only";
import { createClient } from "@supabase/supabase-js";

// Uses the SECRET key and bypasses RLS.
// Only use inside API routes / server code. Never import in a client component.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}