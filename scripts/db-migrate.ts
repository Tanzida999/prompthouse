/**
 * Applies netlify/database/migrations to a LOCAL Postgres (Netlify applies
 * them itself on deploy). Usage:
 *   npm run db:migrate            # apply pending migrations
 *   npm run db:reset              # wipe the local database, then apply all
 * Reads NETLIFY_DB_URL from .env.local. Refuses non-local databases.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const DIR = "netlify/database/migrations";
const url = process.env.NETLIFY_DB_URL;
if (!url) throw new Error("NETLIFY_DB_URL is not set (see .env.example).");
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1"].includes(host)) {
  throw new Error(`Refusing to run against ${host}: hosted databases are migrated by Netlify on deploy.`);
}

/** Both Netlify formats: `<name>.sql` and `<name>/migration.sql`, sorted by name. */
function migrations() {
  return readdirSync(DIR)
    .map((entry) => {
      const full = join(DIR, entry);
      if (statSync(full).isDirectory()) return { name: entry, file: join(full, "migration.sql") };
      return entry.endsWith(".sql") ? { name: entry.slice(0, -4), file: full } : null;
    })
    .filter((m): m is { name: string; file: string } => m !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  if (process.argv.includes("--reset")) {
    await client.query("drop schema public cascade; create schema public;");
    console.log("Local database wiped.");
  }
  await client.query("create table if not exists _local_migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await client.query<{ name: string }>("select name from _local_migrations")).rows.map((r) => r.name));
  let applied = 0;
  for (const m of migrations()) {
    if (done.has(m.name)) continue;
    await client.query("begin");
    try {
      await client.query(readFileSync(m.file, "utf8"));
      await client.query("insert into _local_migrations (name) values ($1)", [m.name]);
      await client.query("commit");
      console.log(`applied ${m.name}`);
      applied++;
    } catch (err) {
      await client.query("rollback");
      throw new Error(`${m.name} failed: ${(err as Error).message}`);
    }
  }
  console.log(applied ? `${applied} migration(s) applied.` : "Up to date.");
} finally {
  await client.end();
}
