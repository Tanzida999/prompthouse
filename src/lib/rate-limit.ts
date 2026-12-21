import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Fixed-window rate limit stored in Postgres (works across serverless instances).
 * Returns true when the call is allowed. Fails open only if the DB call errors,
 * and logs it, so an outage doesn't lock every user out.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  // Store only a one-way hash: keys contain IP addresses and emails.
  const hashed = createHash("sha256").update(key).digest("base64url");
  const { data, error } = await createAdminClient().rpc("check_rate_limit", {
    p_key: hashed,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit] check failed", error.message);
    return true;
  }
  return data === true;
}
