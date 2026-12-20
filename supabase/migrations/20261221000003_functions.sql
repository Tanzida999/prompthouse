-- =====================================================================
-- Functions
-- =====================================================================

-- Returns the prompt body ONLY if the caller has access:
--   * admin, OR
--   * logged in AND prompt is published AND
--       (prompt is free OR user bought it (status 'paid') OR user has lifetime)
-- Returns NULL otherwise (never raises, so callers can't probe).
create or replace function public.get_prompt_body(p_slug text)
returns table (body text, version integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_prompt public.prompts%rowtype;
  v_ok     boolean := false;
begin
  select * into v_prompt from public.prompts p where p.slug = p_slug;
  if not found then
    return;
  end if;

  if public.is_admin() then
    v_ok := true;
  elsif v_uid is not null and v_prompt.is_published then
    v_ok := v_prompt.tier = 'free'
      or exists (select 1 from public.profiles pr where pr.id = v_uid and pr.has_lifetime)
      or exists (
        select 1 from public.purchases pu
        where pu.user_id = v_uid and pu.prompt_id = v_prompt.id and pu.status = 'paid'
      );
  end if;

  if v_ok then
    return query
      select c.body, c.version from public.prompt_contents c where c.prompt_id = v_prompt.id;
  end if;
end;
$$;

revoke all on function public.get_prompt_body(text) from public, anon;
grant execute on function public.get_prompt_body(text) to authenticated;

-- Does the current user have access to a prompt? (for UI state, no body)
create or replace function public.has_prompt_access(p_prompt_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_admin()
    or (
      auth.uid() is not null
      and exists (
        select 1 from public.prompts p
        where p.id = p_prompt_id and p.is_published
          and (
            p.tier = 'free'
            or exists (select 1 from public.profiles pr where pr.id = auth.uid() and pr.has_lifetime)
            or exists (
              select 1 from public.purchases pu
              where pu.user_id = auth.uid() and pu.prompt_id = p.id and pu.status = 'paid'
            )
          )
      )
    );
$$;

revoke all on function public.has_prompt_access(uuid) from public, anon;
grant execute on function public.has_prompt_access(uuid) to authenticated;

-- Admin: create/replace a prompt body and bump its version atomically.
create or replace function public.admin_save_prompt_body(p_prompt_id uuid, p_body text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_body is null or char_length(p_body) = 0 then
    raise exception 'body required' using errcode = '22023';
  end if;

  insert into public.prompt_contents (prompt_id, body, version)
  values (p_prompt_id, p_body, 1)
  on conflict (prompt_id) do update
    set body = excluded.body,
        version = public.prompt_contents.version + 1
    where public.prompt_contents.body is distinct from excluded.body
  returning version into v_version;

  if v_version is null then
    -- body unchanged: keep the current version
    select version into v_version from public.prompt_contents where prompt_id = p_prompt_id;
  end if;
  return v_version;
end;
$$;

revoke all on function public.admin_save_prompt_body(uuid, text) from public, anon;
grant execute on function public.admin_save_prompt_body(uuid, text) to authenticated;

-- Fixed-window rate limiter. Returns true if the call is allowed.
-- Service role only (called from route handlers).
create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set count = case
          when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
          else r.count + 1
        end,
        window_start = case
          when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
          else r.window_start
        end
  returning count into v_count;

  -- opportunistic cleanup
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- Helper functions are callable by the API roles only where needed.
-- is_admin() is referenced by RLS policies that anon also evaluates, so anon
-- needs EXECUTE (it simply returns false for anonymous callers).
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;
