// Runs every Netlify Database migration against an in-memory Postgres
// (PGlite), then checks the access rules, constraints and helper functions.
//   npm run test:db
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";

const dir = new URL("../netlify/database/migrations/", import.meta.url).pathname;
const db = new PGlite();
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const f of files) {
  await db.exec(fs.readFileSync(dir + f, "utf8"));
  console.log("applied", f);
}
const seed = files.find((f) => f.includes("seed"));
await db.exec(fs.readFileSync(dir + seed, "utf8"));
console.log("re-ran seed (idempotent)\n");

const U = {
  a: "11111111-1111-1111-1111-111111111111",
  b: "22222222-2222-2222-2222-222222222222",
  l: "33333333-3333-3333-3333-333333333333",
  adm: "44444444-4444-4444-4444-444444444444",
};
for (const [k, id] of Object.entries(U)) await db.query("insert into profiles (id, email) values ($1, $2)", [id, `${k}@x.com`]);
await db.exec(`update profiles set is_admin = true where id = '${U.adm}';
update profiles set has_lifetime = true where id = '${U.l}';
insert into prompts (slug, title, type, is_published) values ('draft-one', 'Draft', 'section', false);
insert into purchases (user_id, prompt_id, kind, stripe_session_id, amount_cents)
  select '${U.b}', id, 'single', 'cs_1', 2900 from prompts where slug = 'monolith-studio';`);

let pass = 0;
let fail = 0;
async function q(sql, params = []) {
  try {
    return { rows: (await db.query(sql, params)).rows };
  } catch (e) {
    return { error: e.message };
  }
}
function check(name, cond, info) {
  if (cond) {
    pass++;
    console.log("  ok  ", name);
  } else {
    fail++;
    console.log("  FAIL", name, JSON.stringify(info));
  }
}
const body = (slug, uid) => q("select * from get_prompt_body($1, $2)", [slug, uid]);
const access = (slug, uid) => q("select has_prompt_access((select id from prompts where slug = $1), $2) ok", [slug, uid]);
const NOBODY = "99999999-9999-9999-9999-999999999999";

let r = await q("select slug from prompts where is_published");
check("seed: 6 published prompts", r.rows?.length === 6, r);
r = await q("select count(*)::int n from prompt_contents");
check("seed: every seeded prompt has a body", r.rows?.[0]?.n === 6, r);

// get_prompt_body: the one gate for prompt text
r = await body("velvet-scroll-hero", NOBODY);
check("unknown user gets no body (even free)", r.rows?.length === 0, r);
r = await body("velvet-scroll-hero", U.a);
check("user A gets FREE body", r.rows?.[0]?.body?.length > 100, r);
r = await body("monolith-studio", U.a);
check("user A gets NO premium body", r.rows?.length === 0, r);
r = await body("draft-one", U.a);
check("user A gets no draft", r.rows?.length === 0, r);
r = await body("monolith-studio", U.b);
check("buyer B gets purchased body", r.rows?.[0]?.body?.length > 100, r);
r = await body("orbit-product-scene", U.b);
check("buyer B gets no other premium body", r.rows?.length === 0, r);
r = await body("orbit-product-scene", U.l);
check("Lifetime gets premium body", r.rows?.[0]?.body?.length > 100, r);
r = await body("monolith-studio", null);
check("null user gets nothing", r.rows?.length === 0, r);
r = await body("monolith-studio' or '1'='1", U.a);
check("slug is a parameter, not SQL", r.rows?.length === 0, r);

// has_prompt_access (UI state)
r = await access("monolith-studio", U.adm);
check("admin has access", r.rows?.[0]?.ok === true, r);
r = await access("monolith-studio", U.a);
check("user A has no access", r.rows?.[0]?.ok === false, r);
r = await access("monolith-studio", U.b);
check("buyer B has access", r.rows?.[0]?.ok === true, r);

// save_prompt_body versioning
const draft = "(select id from prompts where slug = 'draft-one')";
r = await q(`select save_prompt_body(${draft}, 'v1') v`);
check("save body: v1", r.rows?.[0]?.v === 1, r);
r = await q(`select save_prompt_body(${draft}, 'v2') v`);
check("save body: changed text bumps to v2", r.rows?.[0]?.v === 2, r);
r = await q(`select save_prompt_body(${draft}, 'v2') v`);
check("save body: unchanged text keeps v2", r.rows?.[0]?.v === 2, r);
r = await q(`select save_prompt_body(${draft}, '')`);
check("save body: empty text rejected", !!r.error, r);
r = await body("draft-one", U.adm);
check("admin reads draft body", r.rows?.[0]?.body === "v2", r);

// rate limit
await q("select check_rate_limit('ip:1', 2, 60)");
await q("select check_rate_limit('ip:1', 2, 60)");
r = await q("select check_rate_limit('ip:1', 2, 60) a");
check("rate limit blocks the 3rd call", r.rows?.[0]?.a === false, r);
await db.exec("update rate_limits set window_start = now() - interval '2 minutes' where key = 'ip:1'");
r = await q("select check_rate_limit('ip:1', 2, 60) a");
check("rate limit resets after the window", r.rows?.[0]?.a === true, r);

// refunds and purchase constraints
await db.exec("update purchases set status = 'refunded' where stripe_session_id = 'cs_1'");
r = await body("monolith-studio", U.b);
check("refunded buyer loses access", r.rows?.length === 0, r);
const buy = (slug, cs) =>
  q(`insert into purchases (user_id, prompt_id, kind, stripe_session_id) select $1, id, 'single', $2 from prompts where slug = $3
     on conflict (stripe_session_id) do nothing returning id`, [U.b, cs, slug]);
r = await buy("monolith-studio", "cs_2");
check("re-buy after refund allowed", r.rows?.length === 1, r);
r = await buy("monolith-studio", "cs_3");
check("double active purchase blocked", !!r.error, r);
r = await buy("orbit-product-scene", "cs_2");
check("same checkout session is recorded once", r.rows?.length === 0, r);
r = await q(`insert into purchases (user_id, kind, stripe_session_id) values ($1, 'single', 'cs_x')`, [U.a]);
check("single purchase needs a prompt", !!r.error, r);
r = await q(`insert into purchases (user_id, kind, stripe_session_id) values ($1, 'lifetime', 'cs_l1')`, [U.a]);
r = await q(`insert into purchases (user_id, kind, stripe_session_id) values ($1, 'lifetime', 'cs_l2')`, [U.a]);
check("one active Lifetime per user", !!r.error, r);
r = await q("delete from prompts where slug = 'monolith-studio'");
check("a purchased prompt cannot be deleted", !!r.error, r);

// profiles, logins and sessions
r = await q("insert into profiles (email) values ('Mixed@Case.com')");
check("emails must be lowercase", !!r.error, r);
r = await q("insert into profiles (email) values ('a@x.com')");
check("one profile per email", !!r.error, r);
await db.exec(`insert into sessions (id_hash, user_id, expires_at) values ('s1', '${U.a}', now() + interval '1 day')`);
await db.exec(`delete from profiles where id = '${U.a}'`);
r = await q("select 1 from sessions where id_hash = 's1'");
check("deleting a user deletes their sessions", r.rows?.length === 0, r);
r = await q("insert into prompts (slug, title, type) values ('Bad Slug', 'x', 'section')");
check("slug format enforced", !!r.error, r);
r = await q("insert into prompts (slug, title, type, live_demo_url) values ('js-demo', 'x', 'section', 'javascript:alert(1)')");
check("live demo URL must be http(s)", !!r.error, r);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
