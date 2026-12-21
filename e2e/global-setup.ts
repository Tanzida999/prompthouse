import { admin } from "./helpers";
import { cleanup } from "./cleanup";

/** Refuses to run against anything but a local Supabase, then clears leftovers. */
export default async function globalSetup() {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://invalid");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) && process.env.E2E_ALLOW_REMOTE !== "1") {
    throw new Error(`E2E tests create and delete users. Refusing to run against ${url.host} (set E2E_ALLOW_REMOTE=1 to override).`);
  }
  const { error } = await admin.from("prompts").select("id").limit(1);
  if (error) throw new Error(`Local Supabase isn't reachable (${error.message}). Run: npm run db:start`);
  await cleanup();
  // Fresh rate-limit windows so repeated runs don't trip the per-IP limits.
  await admin.from("rate_limits").delete().neq("key", "");
}
