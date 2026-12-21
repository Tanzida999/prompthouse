import { admin } from "./helpers";

/** Deletes everything the suite created: users (cascades to purchases), prompts, signups. */
export async function cleanup() {
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ids.push(...data.users.filter((u) => u.email?.startsWith("e2e-")).map((u) => u.id));
    if (data.users.length < 200) break;
  }
  for (const id of ids) await admin.auth.admin.deleteUser(id);
  await admin.from("prompts").delete().like("slug", "e2e-%");
  await admin.from("email_signups").delete().like("email", "e2e-%");
}
