import { getConnectionString, getDatabase, type DatabaseConnection } from "@netlify/database";

/**
 * The shared connection pool. Server code imports it through src/lib/db.ts
 * (which is "server-only"); the request proxy imports it directly because
 * the proxy isn't bundled with the react-server condition. Never import this
 * from a client component: the connection string stays on the server.
 */
type QueryResultLike = { rows: unknown[] };
type ClientLike = { query(text: string, params?: unknown[]): Promise<QueryResultLike>; release(): void };
/** The part of the pool we use; both drivers (pg and Neon serverless) provide it. */
export type PoolLike = { query(text: string, params?: unknown[]): Promise<QueryResultLike>; connect(): Promise<ClientLike> };

let connection: DatabaseConnection | null = null;
export const pool = () => (connection ??= getDatabase()).pool as unknown as PoolLike;

export function isDatabaseConfigured() {
  try {
    return Boolean(getConnectionString());
  } catch {
    return false;
  }
}
