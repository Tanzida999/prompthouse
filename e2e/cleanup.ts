import { sql } from "./helpers";

/** Deletes everything the suite created: users (cascades to sessions and purchases), prompts, signups. */
export async function cleanup() {
  await sql("delete from purchases where user_id in (select id from profiles where email like 'e2e-%')");
  await sql("delete from profiles where email like 'e2e-%'");
  await sql("delete from login_tokens where email like 'e2e-%'");
  await sql("delete from prompts where slug like 'e2e-%'");
  await sql("delete from email_signups where email like 'e2e-%'");
}
