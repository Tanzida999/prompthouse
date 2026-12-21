import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string };

/**
 * Data Access Layer: the verified current user, or null.
 * getClaims() validates the JWT signature — never trust getSession() on the server.
 * Reads cookies → callers must render inside <Suspense>.
 */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  // Always touch cookies so pages using this are rendered per request,
  // even in a build without Supabase keys.
  await cookies();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: String(data.claims.email ?? "") };
});

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, is_admin, has_lifetime, marketing_consent, created_at")
    .eq("id", user.id)
    .single();
  return data;
});

/** Redirects to /login (then back to `next`) when logged out. */
export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Admin gate: everyone who isn't an admin gets a 404 (the route "doesn't exist"). */
export async function requireAdmin() {
  const profile = await getProfile();
  if (!profile?.is_admin) notFound();
  return profile;
}

/** For server actions and route handlers: the admin profile, or null (never throws). */
export async function getAdmin() {
  const profile = await getProfile();
  return profile?.is_admin ? profile : null;
}
