import { cleanup } from "./cleanup";
import { pool } from "./helpers";

export default async function globalTeardown() {
  await cleanup();
  await pool.end();
}
