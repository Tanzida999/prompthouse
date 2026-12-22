import pg from "pg";

/**
 * The shared Postgres connection pool (Neon in production, Docker locally).
 * Server code imports it through src/lib/db.ts (which is "server-only"); the
 * request proxy imports it directly because the proxy isn't bundled with the
 * react-server condition. Never import this from a client component: the
 * connection string stays on the server.
 *
 * Created once per server instance (never per request). Each Netlify
 * function instance keeps at most a few connections, so use Neon's
 * *pooled* connection string (host contains "-pooler").
 */
export type PoolLike = Pick<pg.Pool, "query" | "connect">;

const url = () => process.env.DATABASE_URL ?? "";

let shared: pg.Pool | null = null;
export function pool(): PoolLike {
  if (!shared) {
    const connectionString = url();
    if (!connectionString) throw new Error("DATABASE_URL is not set.");
    shared = new pg.Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10_000,
      // Neon wakes from idle in a second or two; leave room for that.
      connectionTimeoutMillis: 10_000,
    });
    shared.on("error", (err) => console.error("[db] idle client error", err.message));
  }
  return shared;
}

export const isDatabaseConfigured = () => url().length > 0;
