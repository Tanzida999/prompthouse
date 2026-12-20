-- =====================================================================
-- PromptHouse schema
-- =====================================================================

create type public.prompt_type as enum ('template', 'section', '3d', 'motion');
create type public.prompt_tier as enum ('free', 'premium');
create type public.prompt_tone as enum ('dark', 'light');
create type public.purchase_kind as enum ('single', 'lifetime', 'free');
create type public.purchase_status as enum ('paid', 'refunded');

-- ---------------------------------------------------------------------
-- profiles (1:1 with auth.users, created by trigger)
-- ---------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  email              text not null,
  full_name          text check (char_length(full_name) <= 120),
  is_admin           boolean not null default false,
  has_lifetime       boolean not null default false,
  stripe_customer_id text unique,
  marketing_consent  boolean not null default false,
  created_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- prompts (public catalog — never contains the prompt text)
-- ---------------------------------------------------------------------
create table public.prompts (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title             text not null check (char_length(title) between 1 and 120),
  short_description text not null default '' check (char_length(short_description) <= 280),
  long_description  text not null default '' check (char_length(long_description) <= 10000),
  type              public.prompt_type not null,
  tier              public.prompt_tier not null default 'premium',
  tone              public.prompt_tone not null default 'dark',
  tags              text[] not null default '{}',
  tools             text[] not null default '{}',
  price_cents       integer not null default 2900 check (price_cents >= 0),
  stripe_price_id   text,
  thumbnail_url     text,
  preview_video_url text,
  before_video_url  text,
  after_video_url   text,
  live_demo_url     text,
  is_published      boolean not null default false,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index prompts_published_idx on public.prompts (is_published, sort_order, created_at desc);

-- ---------------------------------------------------------------------
-- prompt_contents (SECRET — no policies; read only via get_prompt_body)
-- ---------------------------------------------------------------------
create table public.prompt_contents (
  id         uuid primary key default gen_random_uuid(),
  prompt_id  uuid not null unique references public.prompts (id) on delete cascade,
  body       text not null,
  version    integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- purchases (written only by the server with the service role)
-- ---------------------------------------------------------------------
create table public.purchases (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  -- restrict: a purchased prompt can be unpublished but never deleted
  prompt_id             uuid references public.prompts (id) on delete restrict,
  kind                  public.purchase_kind not null,
  stripe_session_id     text unique,
  stripe_payment_intent text,
  amount_cents          integer not null default 0 check (amount_cents >= 0),
  currency              text not null default 'usd',
  status                public.purchase_status not null default 'paid',
  created_at            timestamptz not null default now(),
  constraint purchases_prompt_matches_kind check (
    (kind = 'lifetime' and prompt_id is null) or (kind <> 'lifetime' and prompt_id is not null)
  )
);
create index purchases_user_idx on public.purchases (user_id, created_at desc);
create index purchases_payment_intent_idx on public.purchases (stripe_payment_intent);
-- A user can hold at most one active purchase per prompt, and one active lifetime.
create unique index purchases_one_active_per_prompt
  on public.purchases (user_id, prompt_id) where status = 'paid' and prompt_id is not null;
create unique index purchases_one_active_lifetime
  on public.purchases (user_id) where status = 'paid' and kind = 'lifetime';

-- ---------------------------------------------------------------------
-- email_signups (free-prompt / newsletter)
-- ---------------------------------------------------------------------
create table public.email_signups (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(email) and char_length(email) <= 320),
  source            text not null default 'unknown' check (char_length(source) <= 40),
  marketing_consent boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Infrastructure tables (service role only)
-- ---------------------------------------------------------------------
create table public.stripe_events (
  id           text primary key,          -- Stripe event id (evt_...)
  type         text not null,
  processed_at timestamptz not null default now()
);

create table public.rate_limits (
  key          text primary key,
  window_start timestamptz not null,
  count        integer not null
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger prompts_updated_at before update on public.prompts
  for each row execute function public.set_updated_at();
create trigger prompt_contents_updated_at before update on public.prompt_contents
  for each row execute function public.set_updated_at();

-- Create a profile whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(coalesce(new.email, '')))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync if a user changes their email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Belt and braces: even if a grant is loosened later, end users can never
-- change privileged profile columns. Only the service role / postgres can.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from old.id
      or new.email is distinct from old.email
      or new.is_admin is distinct from old.is_admin
      or new.has_lifetime is distinct from old.has_lifetime
      or new.stripe_customer_id is distinct from old.stripe_customer_id
      or new.created_at is distinct from old.created_at then
      raise exception 'not allowed to change protected profile fields'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();
