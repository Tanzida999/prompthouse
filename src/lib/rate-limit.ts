import "server-only";
import { createHash } from "node:crypto";
import { queryOne } from "@/lib/db";

/**
 * Fixed-window rate limit stored in Postgres (works across serverless instances).
 * Returns true when the call is allowed. Fails open only if the DB call errors,
 * and logs it, so an outage doesn't lock every user out.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  // Store only a one-way hash: keys contain IP addresses and emails.
  const hashed = createHash("sha256").update(key).digest("base64url");
  try {
    const row = await queryOne<{ allowed: boolean }>("select check_rate_limit($1, $2, $3) as allowed", [
      hashed,
      limit,
      windowSeconds,
    ]);
    return row?.allowed === true;
  } catch (err) {
    console.error("[rate-limit] check failed", (err as Error).message);
    return true;
  }
}
