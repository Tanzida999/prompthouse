-- =====================================================================
-- PromptHouse schema (Netlify Database / Postgres)
--
-- Security model: the database is reachable only from server code (the
-- connection string never leaves the server). Every access decision is made
-- on the server, and prompt text is read only through get_prompt_body(),
-- which performs the access check itself.
-- =====================================================================

create type prompt_type as enum ('template', 'section', '3d', 'motion');
create type prompt_tier as enum ('free', 'premium');
create type prompt_tone as enum ('dark', 'light');
create type purchase_kind as enum ('single', 'lifetime', 'free');
create type purchase_status as enum ('paid', 'refunded');

-- ---------------------------------------------------------------------
-- profiles: one row per user (created on first login)
-- ---------------------------------------------------------------------
create table profiles (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique check (email = lower(email) and char_length(email) <= 320),
  full_name          text check (char_length(full_name) <= 120),
  is_admin           boolean not null default false,
  has_lifetime       boolean not null default false,
  stripe_customer_id text unique,
  marketing_consent  boolean not null default false,
  created_at         timestamptz not null default now(),
  last_login_at      timestamptz
);

-- ---------------------------------------------------------------------
-- Login: one-time magic-link tokens and server-side sessions.
-- Only SHA-256 hashes are stored, never the tokens themselves.
-- ---------------------------------------------------------------------
create table login_tokens (
  token_hash text primary key,
  email      text not null check (email = lower(email)),
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create index login_tokens_expires_idx on login_tokens (expires_at);

create table sessions (
  id_hash      text primary key,
  user_id      uuid not null references profiles (id) on delete cascade,
  expires_at   timestamptz not null,
  created_at   timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);
create index sessions_expires_idx on sessions (expires_at);

-- ---------------------------------------------------------------------
-- prompts: public catalog (never contains the prompt text)
-- ---------------------------------------------------------------------
create table prompts (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title             text not null check (char_length(title) between 1 and 120),
  short_description text not null default '' check (char_length(short_description) <= 280),
  long_description  text not null default '' check (char_length(long_description) <= 10000),
  type              prompt_type not null,
  tier              prompt_tier not null default 'premium',
  tone              prompt_tone not null default 'dark',
  tags              text[] not null default '{}',
  tools             text[] not null default '{}',
  price_cents       integer not null default 2900 check (price_cents >= 0),
  stripe_price_id   text,
  thumbnail_url     text,
  preview_video_url text,
  before_video_url  text,
  after_video_url   text,
  live_demo_url     text check (live_demo_url is null or live_demo_url ~* '^https?://'),
  is_published      boolean not null default false,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index prompts_published_idx on prompts (is_published, sort_order, created_at desc);

-- ---------------------------------------------------------------------
-- prompt_contents: SECRET. App code reads it only via get_prompt_body().
-- ---------------------------------------------------------------------
create table prompt_contents (
  id         uuid primary key default gen_random_uuid(),
  prompt_id  uuid not null unique references prompts (id) on delete cascade,
  body       text not null check (char_length(body) > 0),
  version    integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- purchases (written only by the Stripe webhook)
-- ---------------------------------------------------------------------
create table purchases (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references profiles (id) on delete cascade,
  -- restrict: a purchased prompt can be unpublished but never deleted
  prompt_id             uuid references prompts (id) on delete restrict,
  kind                  purchase_kind not null,
  stripe_session_id     text unique,
  stripe_payment_intent text,
  amount_cents          integer not null default 0 check (amount_cents >= 0),
  currency              text not null default 'usd',
  status                purchase_status not null default 'paid',
  created_at            timestamptz not null default now(),
  constraint purchases_prompt_matches_kind check (
    (kind = 'lifetime' and prompt_id is null) or (kind <> 'lifetime' and prompt_id is not null)
  )
);
create index purchases_user_idx on purchases (user_id, created_at desc);
create index purchases_payment_intent_idx on purchases (stripe_payment_intent);
-- At most one active purchase per prompt per user, and one active Lifetime.
create unique index purchases_one_active_per_prompt
  on purchases (user_id, prompt_id) where status = 'paid' and prompt_id is not null;
create unique index purchases_one_active_lifetime
  on purchases (user_id) where status = 'paid' and kind = 'lifetime';

-- ---------------------------------------------------------------------
-- email_signups (free prompt / newsletter)
-- ---------------------------------------------------------------------
create table email_signups (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email) and char_length(email) <= 320),
  source            text not null default 'unknown' check (char_length(source) <= 40),
  marketing_consent boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Infrastructure
-- ---------------------------------------------------------------------
create table stripe_events (
  id           text primary key,          -- Stripe event id (evt_...)
  type         text not null,
  processed_at timestamptz not null default now()
);

create table rate_limits (
  key          text primary key,
  window_start timestamptz not null,
  count        integer not null
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger prompts_updated_at before update on prompts
  for each row execute function set_updated_at();
create trigger prompt_contents_updated_at before update on prompt_contents
  for each row execute function set_updated_at();

-- =====================================================================
-- Functions
-- =====================================================================

-- Returns the prompt body ONLY if this user may read it:
--   admin, OR prompt is published AND (free OR paid purchase OR Lifetime).
-- Returns no row otherwise (never raises, so callers can't probe).
create function get_prompt_body(p_slug text, p_user_id uuid)
returns table (body text, version integer)
language sql
stable
as $$
  select c.body, c.version
  from prompts p
  join prompt_contents c on c.prompt_id = p.id
  join profiles u on u.id = p_user_id
  where p.slug = p_slug
    and (
      u.is_admin
      or (
        p.is_published
        and (
          p.tier = 'free'
          or u.has_lifetime
          or exists (
            select 1 from purchases pu
            where pu.user_id = u.id and pu.prompt_id = p.id and pu.status = 'paid'
          )
        )
      )
    );
$$;

-- Does this user have access to a prompt? (UI state only, never the body)
create function has_prompt_access(p_prompt_id uuid, p_user_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from prompts p
    join profiles u on u.id = p_user_id
    where p.id = p_prompt_id
      and (
        u.is_admin
        or (
          p.is_published
          and (
            p.tier = 'free'
            or u.has_lifetime
            or exists (
              select 1 from purchases pu
              where pu.user_id = u.id and pu.prompt_id = p.id and pu.status = 'paid'
            )
          )
        )
      )
  );
$$;

-- Create/replace a prompt body; bumps the version only when the text changed.
create function save_prompt_body(p_prompt_id uuid, p_body text)
returns integer
language plpgsql
as $$
declare
  v_version integer;
begin
  if p_body is null or char_length(p_body) = 0 then
    raise exception 'body required' using errcode = '22023';
  end if;

  insert into prompt_contents (prompt_id, body, version)
  values (p_prompt_id, p_body, 1)
  on conflict (prompt_id) do update
    set body = excluded.body,
        version = prompt_contents.version + 1
    where prompt_contents.body is distinct from excluded.body
  returning version into v_version;

  if v_version is null then
    select version into v_version from prompt_contents where prompt_id = p_prompt_id;
  end if;
  return v_version;
end;
$$;

-- Fixed-window rate limiter. Returns true if the call is allowed.
create function check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
as $$
declare
  v_count integer;
begin
  insert into rate_limits as r (key, window_start, count)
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

  -- Opportunistic cleanup of old rows (rate limits, used/expired login links, sessions).
  if random() < 0.01 then
    delete from rate_limits where window_start < now() - interval '1 day';
    delete from login_tokens where expires_at < now() - interval '1 day';
    delete from sessions where expires_at < now();
  end if;

  return v_count <= p_limit;
end;
$$;
