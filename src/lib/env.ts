import { z } from "zod";

/**
 * Public env (inlined at build time). Literal `process.env.X` references are
 * required so Next.js can inline them into client bundles.
 */
const publicSchema = z.object({
  url: z.url(),
  anonKey: z.string().min(20),
});

export function getSupabasePublicEnv() {
  const parsed = publicSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return parsed.success ? parsed.data : null;
}

export const isSupabaseConfigured = () => getSupabasePublicEnv() !== null;

export function requireSupabasePublicEnv() {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
  }
  return env;
}
