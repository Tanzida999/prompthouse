import "server-only";
import { getUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import type { PublicPrompt } from "@/lib/catalog";

export type PromptAccess =
  | { state: "unlocked"; body: string; version: number }
  | { state: "login-free" } // free prompt, logged out
  | { state: "login" } // premium prompt, logged out
  | { state: "locked" }; // premium prompt, logged in, no access

/**
 * The ONLY place the app reads prompt text for visitors. The database
 * function get_prompt_body() performs the access check itself,
 * so even a bug here can't leak text to someone without access.
 * Not cached: result is per-user.
 */
export async function getPromptAccess(prompt: PublicPrompt): Promise<PromptAccess> {
  const user = await getUser();
  if (!user) return { state: prompt.tier === "free" ? "login-free" : "login" };

  try {
    const row = await queryOne<{ body: string; version: number }>(
      "select body, version from get_prompt_body($1, $2)",
      [prompt.slug, user.id],
    );
    if (row?.body) return { state: "unlocked", body: row.body, version: row.version };
  } catch (err) {
    console.error("[access] get_prompt_body failed", (err as Error).message);
  }
  return { state: "locked" };
}
