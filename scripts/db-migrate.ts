/**
 * Applies db/migrations/*.sql in name order, once each.
 *
 *   npm run db:migrate     # local database (DATABASE_URL in .env.local)
 *   npm run db:reset       # wipe the LOCAL database, then apply everything
 *   node scripts/db-migrate.ts --deploy
 *                          # Netlify build: production deploys only (see netlify.toml)
 *
 * Safety:
 * - Local mode refuses any non-local database.
 * - --deploy runs only when Netlify's CONTEXT is "production"; deploy
 *   previews and branch deploys never change the live database.
 * - Each migration runs in its own transaction, under an advisory lock so two
 *   builds can't migrate at once.
 * - Applied migrations are checksummed: editing or deleting one fails the
 *   build. Fix mistakes with a new migration.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const DIR = "db/migrations";
const deploy = process.argv.includes("--deploy");
const reset = process.argv.includes("--reset");

if (deploy && process.env.CONTEXT !== "production") {
  console.log(`[db] ${process.env.CONTEXT ?? "local"} build: skipping migrations (production deploys only).`);
  process.exit(0);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[db] DATABASE_URL is not set. Add it in Netlify → Environment variables (see docs/DEPLOY.md).");
  process.exit(1);
}
const host = new URL(url).hostname;
const isLocal = ["localhost", "127.0.0.1"].includes(host);
if (!deploy && !isLocal) {
  console.error(`[db] Refusing to run against ${host}: production is migrated by the Netlify build.`);
  process.exit(1);
}
if (reset && !isLocal) {
  console.error("[db] --reset only works on a local database.");
  process.exit(1);
}

const migrations = readdirSync(DIR)
  .filter((f) => /^\d+_[a-z0-9_-]+\.sql$/.test(f))
  .sort()
  .map((f) => {
    const sql = readFileSync(join(DIR, f), "utf8");
    return { name: f.slice(0, -4), sql, checksum: createHash("sha256").update(sql).digest("hex") };
  });

const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 20_000 });
try {
  await client.connect();
} catch (err) {
  console.error(`[db] Can't connect to ${host}: ${(err as Error).message}`);
  process.exit(1);
}
let failed = false;
try {
  await client.query("select pg_advisory_lock(7461626)");
  if (reset) {
    await client.query("drop schema public cascade; create schema public;");
    console.log("[db] Local database wiped.");
  }
  await client.query(`create table if not exists schema_migrations (
    name text primary key,
    checksum text not null,
    applied_at timestamptz not null default now()
  )`);
  const applied = new Map(
    (await client.query<{ name: string; checksum: string }>("select name, checksum from schema_migrations")).rows.map(
      (r) => [r.name, r.checksum],
    ),
  );

  for (const [name, checksum] of applied) {
    const file = migrations.find((m) => m.name === name);
    if (!file) throw new Error(`${name} was applied but its file is missing. Restore it from git.`);
    if (file.checksum !== checksum) throw new Error(`${name} was edited after being applied. Restore it and add a new migration instead.`);
  }
  const lastApplied = [...applied.keys()].sort().at(-1);
  const pending = migrations.filter((m) => !applied.has(m.name));
  for (const m of pending) {
    if (lastApplied && m.name < lastApplied) {
      throw new Error(`${m.name} sorts before the already-applied ${lastApplied}. Give it a later timestamp.`);
    }
  }

  for (const m of pending) {
    await client.query("begin");
    try {
      await client.query(m.sql);
      await client.query("insert into schema_migrations (name, checksum) values ($1, $2)", [m.name, m.checksum]);
      await client.query("commit");
      console.log(`[db] applied ${m.name}`);
    } catch (err) {
      await client.query("rollback");
      throw new Error(`${m.name} failed: ${(err as Error).message}`);
    }
  }
  console.log(pending.length ? `[db] ${pending.length} migration(s) applied.` : "[db] Up to date.");
} catch (err) {
  console.error(`[db] ${(err as Error).message}`);
  failed = true;
} finally {
  await client.end();
}
process.exit(failed ? 1 : 0);
