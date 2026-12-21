import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import { requireSupabasePublicEnv } from "@/lib/env";
import type { Database } from "@/lib/types/database";
import { sessionCookieOptions } from "@/lib/supabase/cookie-options";

/**
 * Per-request client acting as the logged-in user (RLS applies).
 * Reads cookies, so callers must render inside <Suspense>.
 */
export async function createClient() {
  const { url, anonKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();
  // supabase-js reads the clock (JWT expiry); mark this as request-time IO
  // so Cache Components never tries to bake it into a prerendered shell.
  await io();

  return createServerClient<Database>(url, anonKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}
