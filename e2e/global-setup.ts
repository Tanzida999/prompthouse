import { sql } from "./helpers";
import { cleanup } from "./cleanup";

/** Refuses to run against anything but a local database, then clears leftovers. */
export default async function globalSetup() {
  const url = new URL(process.env.NETLIFY_DB_URL ?? "postgres://invalid");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) && process.env.E2E_ALLOW_REMOTE !== "1") {
    throw new Error(`E2E tests create and delete users. Refusing to run against ${url.host} (set E2E_ALLOW_REMOTE=1 to override).`);
  }
  try {
    await sql("select 1 from prompts limit 1");
  } catch (err) {
    throw new Error(`The local database isn't reachable (${(err as Error).message}). Run: npm run db:start && npm run db:migrate`);
  }
  await cleanup();
  // Fresh rate-limit windows so repeated runs don't trip the per-IP limits.
  await sql("delete from rate_limits");
}
