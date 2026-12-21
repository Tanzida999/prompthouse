import "server-only";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PublicPrompt } from "@/lib/catalog";

export type PromptAccess =
  | { state: "unlocked"; body: string; version: number }
  | { state: "login-free" } // free prompt, logged out
  | { state: "login" } // premium prompt, logged out
  | { state: "locked" }; // premium prompt, logged in, no access

/**
 * The ONLY place the app reads prompt text for visitors. The database
 * function get_prompt_body() performs the access check itself (RLS-proof),
 * so even a bug here can't leak text to someone without access.
 * Not cached: result is per-user.
 */
export async function getPromptAccess(prompt: PublicPrompt): Promise<PromptAccess> {
  const user = await getUser();
  if (!user) return { state: prompt.tier === "free" ? "login-free" : "login" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_prompt_body", { p_slug: prompt.slug });
  if (error) console.error("[access] get_prompt_body failed", error.message);
  const row = data?.[0];
  if (row?.body) return { state: "unlocked", body: row.body, version: row.version };
  return { state: "locked" };
}
