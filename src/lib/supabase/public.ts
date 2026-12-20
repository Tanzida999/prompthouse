import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";

/**
 * Anonymous, cookie-less client for the public catalog. Safe inside
 * "use cache" scopes because it never carries a user session.
 * Returns null when Supabase isn't configured (build without keys).
 */
export function createPublicClient() {
  const env = getSupabasePublicEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
