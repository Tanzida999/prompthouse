import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";
import type { Database } from "@/lib/types/database";

/**
 * SERVICE ROLE client — bypasses RLS. Server-only (enforced by "server-only").
 * Use only in webhooks, signup/login routes and admin code after an is_admin check.
 */
export function createAdminClient() {
  const { url } = requireSupabasePublicEnv();
  return createClient<Database>(url, serverEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
