import "server-only";
import { isDatabaseConfigured, pool } from "@/lib/db-pool";

/**
 * Postgres (Neon in production). The connection string is DATABASE_URL:
 * a Netlify environment variable (secret) in production, .env.local locally.
 * The connection string is server-only: browsers never talk to the database,
 * so every access decision is made in server code.
 */
export { isDatabaseConfigured };

type Row = Record<string, unknown>;

/** pg returns Date objects for timestamps; the app works with ISO strings. */
function normalize<T>(row: Row): T {
  for (const key of Object.keys(row)) {
    const value = row[key];
    if (value instanceof Date) row[key] = value.toISOString();
  }
  return row as T;
}

/** Parameterized query ($1, $2…). Never interpolate values into `text`. */
export async function query<T = Row>(text: string, params: readonly unknown[] = []): Promise<T[]> {
  const result = await pool().query(text, params as unknown[]);
  return (result.rows as Row[]).map((r) => normalize<T>(r));
}

export async function queryOne<T = Row>(text: string, params: readonly unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

export type Tx = {
  query: <T = Row>(text: string, params?: readonly unknown[]) => Promise<T[]>;
};

/** Runs `fn` in a transaction (BEGIN/COMMIT, ROLLBACK on error). */
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  const tx: Tx = {
    query: async <R = Row>(text: string, params: readonly unknown[] = []) =>
      ((await client.query(text, params as unknown[])).rows as Row[]).map((r) => normalize<R>(r)),
  };
  try {
    await client.query("begin");
    const result = await fn(tx);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Postgres error code (e.g. "23505" unique violation), if any. */
export const pgCode = (err: unknown) => (err as { code?: string } | null)?.code;
