-- =====================================================================
-- Row Level Security — enabled on EVERY table
-- =====================================================================

alter table public.profiles        enable row level security;
alter table public.prompts         enable row level security;
alter table public.prompt_contents enable row level security;
alter table public.purchases       enable row level security;
alter table public.email_signups   enable row level security;
alter table public.stripe_events   enable row level security;
alter table public.rate_limits     enable row level security;

-- Helper: is the current user an admin? SECURITY DEFINER so it can read
-- profiles without recursing through profiles' own RLS policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

-- ---------------------------------------------------------------------
-- Table privileges (column-level where users may write)
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.prompts, public.prompt_contents, public.purchases,
  public.email_signups, public.stripe_events, public.rate_limits from anon, authenticated;

grant select on public.prompts to anon, authenticated;
grant insert, update, delete on public.prompts to authenticated;      -- RLS: admins only
grant select on public.profiles to authenticated;
grant update (full_name, marketing_consent) on public.profiles to authenticated;
grant select on public.purchases to authenticated;
grant select on public.email_signups to authenticated;               -- RLS: admins only
-- prompt_contents, stripe_events, rate_limits: no grants at all.

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- prompts (catalog)
-- ---------------------------------------------------------------------
create policy "prompts: anyone reads published" on public.prompts
  for select to anon, authenticated
  using (is_published or (select public.is_admin()));

create policy "prompts: admins insert" on public.prompts
  for insert to authenticated with check ((select public.is_admin()));
create policy "prompts: admins update" on public.prompts
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "prompts: admins delete" on public.prompts
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- prompt_contents: intentionally NO policies. Not even admins can
-- select it directly; use get_prompt_body() / admin_save_prompt_body().
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- purchases: read own (admins read all). Writes only via service role.
-- ---------------------------------------------------------------------
create policy "purchases: read own" on public.purchases
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------------
-- email_signups: admins read. Inserts only via service role (API route).
-- ---------------------------------------------------------------------
create policy "email_signups: admins read" on public.email_signups
  for select to authenticated using ((select public.is_admin()));

-- stripe_events, rate_limits: no policies (service role only).
