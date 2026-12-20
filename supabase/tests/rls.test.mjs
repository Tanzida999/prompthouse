// Runs every migration + seed against an in-memory Postgres (PGlite) with
// Supabase auth/storage stubs, then asserts RLS and access rules. `npm run test:db`
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
const dir = new URL('../', import.meta.url).pathname;
const db = new PGlite();
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant select on auth.users to service_role;
create schema storage;
create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;`;
await db.exec(stub);
for (const f of fs.readdirSync(dir + 'migrations').sort()) { await db.exec(fs.readFileSync(dir + 'migrations/' + f, 'utf8')); console.log('applied', f); }
await db.exec(fs.readFileSync(dir + 'seed.sql', 'utf8')); console.log('seeded');
await db.exec(fs.readFileSync(dir + 'seed.sql', 'utf8')); console.log('re-seeded (idempotent)');

const U = { a: '11111111-1111-1111-1111-111111111111', b: '22222222-2222-2222-2222-222222222222', l: '33333333-3333-3333-3333-333333333333', adm: '44444444-4444-4444-4444-444444444444' };
for (const [k, id] of Object.entries(U)) await db.query(`insert into auth.users values ($1,$2)`, [id, `${k.toUpperCase()}@x.com`]);
await db.exec(`update public.profiles set is_admin=true where id='${U.adm}'; update public.profiles set has_lifetime=true where id='${U.l}';
insert into public.prompts(slug,title,type,is_published) values ('draft-one','Draft','section',false);
insert into public.purchases(user_id,prompt_id,kind,stripe_session_id,amount_cents) select '${U.b}', id, 'single','cs_1',2900 from public.prompts where slug='monolith-studio';`);

let pass = 0, fail = 0;
async function as(role, uid, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${role};`);
  try { return { rows: (await db.query(sql, params)).rows }; } catch (e) { return { error: e.message }; } finally { await db.exec('reset role'); }
}
function check(name, cond, info) { if (cond) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name, JSON.stringify(info)); } }
const body = (r) => r.rows?.[0]?.body;

let r = await as('anon', null, 'select slug from public.prompts'); check('anon sees 6 published prompts (not draft)', r.rows?.length === 6, r);
r = await as('anon', null, 'select * from public.prompt_contents'); check('anon cannot read prompt_contents', !!r.error, r);
r = await as('anon', null, `select * from public.get_prompt_body('velvet-scroll-hero')`); check('anon cannot call get_prompt_body', !!r.error, r);
r = await as('anon', null, 'select * from public.profiles'); check('anon cannot read profiles', !!r.error, r);
r = await as('anon', null, `insert into public.email_signups(email) values ('x@y.com')`); check('anon cannot insert email_signups', !!r.error, r);
r = await as('authenticated', U.a, 'select * from public.prompt_contents'); check('user cannot read prompt_contents', !!r.error, r);
r = await as('authenticated', U.a, `select * from public.get_prompt_body('velvet-scroll-hero')`); check('user A gets FREE body', body(r)?.length > 100, r);
r = await as('authenticated', U.a, `select * from public.get_prompt_body('monolith-studio')`); check('user A gets NO premium body', r.rows?.length === 0, r);
r = await as('authenticated', U.a, `select * from public.get_prompt_body('draft-one')`); check('user A no draft', r.rows?.length === 0, r);
r = await as('authenticated', U.b, `select * from public.get_prompt_body('monolith-studio')`); check('buyer B gets purchased body', body(r)?.length > 100, r);
r = await as('authenticated', U.b, `select * from public.get_prompt_body('orbit-product-scene')`); check('buyer B no other premium', r.rows?.length === 0, r);
r = await as('authenticated', U.l, `select * from public.get_prompt_body('orbit-product-scene')`); check('lifetime gets premium', body(r)?.length > 100, r);
r = await as('authenticated', U.adm, `select slug from public.prompts`); check('admin sees draft too', r.rows?.length === 7, r);
r = await as('authenticated', U.a, `update public.profiles set is_admin=true where id='${U.a}'`); check('user cannot set is_admin', !!r.error, r);
r = await as('authenticated', U.a, `update public.profiles set has_lifetime=true where id='${U.a}'`); check('user cannot set has_lifetime', !!r.error, r);
r = await as('authenticated', U.a, `update public.profiles set full_name='Ann', marketing_consent=true where id='${U.a}' returning full_name`); check('user can update own name/consent', r.rows?.[0]?.full_name === 'Ann', r);
r = await as('authenticated', U.a, `update public.profiles set full_name='Hack' where id='${U.b}' returning id`); check('user cannot update others', r.rows?.length === 0, r);
r = await as('authenticated', U.a, `select id from public.profiles`); check('user reads only own profile', r.rows?.length === 1, r);
r = await as('authenticated', U.a, `select id from public.purchases`); check('user A sees no purchases', r.rows?.length === 0, r);
r = await as('authenticated', U.b, `select id from public.purchases`); check('user B sees own purchase', r.rows?.length === 1, r);
r = await as('authenticated', U.a, `insert into public.purchases(user_id,kind) values ('${U.a}','lifetime')`); check('user cannot insert purchases', !!r.error, r);
r = await as('authenticated', U.a, `insert into public.prompts(slug,title,type) values ('x','x','section')`); check('user cannot insert prompts', !!r.error, r);
r = await as('authenticated', U.a, `update public.prompts set price_cents=0 returning id`); check('user cannot update prompts', !!r.error || r.rows?.length === 0, r);
r = await as('authenticated', U.a, `select public.admin_save_prompt_body((select id from public.prompts where slug='draft-one'),'x')`); check('non-admin cannot save body', !!r.error, r);
r = await as('authenticated', U.adm, `select public.admin_save_prompt_body((select id from public.prompts where slug='draft-one'),'v1') v`); check('admin save body v1', r.rows?.[0]?.v === 1, r);
r = await as('authenticated', U.adm, `select public.admin_save_prompt_body((select id from public.prompts where slug='draft-one'),'v2') v`); check('admin save bumps to v2', r.rows?.[0]?.v === 2, r);
r = await as('authenticated', U.adm, `select public.admin_save_prompt_body((select id from public.prompts where slug='draft-one'),'v2') v`); check('unchanged body keeps v2', r.rows?.[0]?.v === 2, r);
r = await as('authenticated', U.adm, `select * from public.get_prompt_body('draft-one')`); check('admin reads draft body', body(r) === 'v2', r);
r = await as('authenticated', U.a, `select public.check_rate_limit('k',1,60)`); check('user cannot call rate limit', !!r.error, r);
r = await as('authenticated', U.a, `select * from public.email_signups`); check('user cannot read email_signups', r.rows?.length === 0 || !!r.error, r);
r = await as('authenticated', U.adm, `select public.has_prompt_access((select id from public.prompts where slug='monolith-studio')) ok`); check('admin has_prompt_access', r.rows?.[0]?.ok === true, r);
r = await as('authenticated', U.a, `select public.has_prompt_access((select id from public.prompts where slug='monolith-studio')) ok`); check('user A no access flag', r.rows?.[0]?.ok === false, r);
r = await as('authenticated', U.a, `insert into storage.objects(bucket_id,name) values ('prompt-media','x.png')`); check('user cannot upload media', !!r.error, r);
r = await as('authenticated', U.adm, `insert into storage.objects(bucket_id,name) values ('prompt-media','x.png')`); check('admin can upload media', !r.error, r);
// service role
r = await as('service_role', null, `select public.check_rate_limit('ip:1',2,60) a`); r = await as('service_role', null, `select public.check_rate_limit('ip:1',2,60) a`);
r = await as('service_role', null, `select public.check_rate_limit('ip:1',2,60) a`); check('rate limit blocks 3rd call', r.rows?.[0]?.a === false, r);
// refund removes access
await db.exec(`update public.purchases set status='refunded' where stripe_session_id='cs_1'`);
r = await as('authenticated', U.b, `select * from public.get_prompt_body('monolith-studio')`); check('refunded buyer loses access', r.rows?.length === 0, r);
// one active purchase per prompt
r = await as('service_role', null, `insert into public.purchases(user_id,prompt_id,kind,stripe_session_id) select '${U.b}', id, 'single','cs_2' from public.prompts where slug='monolith-studio'`); check('re-buy after refund allowed', !r.error, r);
r = await as('service_role', null, `insert into public.purchases(user_id,prompt_id,kind,stripe_session_id) select '${U.b}', id, 'single','cs_3' from public.prompts where slug='monolith-studio'`); check('double active purchase blocked', !!r.error, r);
r = await as('service_role', null, `insert into public.purchases(user_id,prompt_id,kind,stripe_session_id) select '${U.b}', id, 'single','cs_2' from public.prompts where slug='orbit-product-scene' on conflict (stripe_session_id) do nothing returning id`); check('idempotent session insert', r.rows?.length === 0, r);
r = await as('service_role', null, `delete from public.prompts where slug='monolith-studio'`); check('purchased prompt cannot be deleted', !!r.error, r);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
