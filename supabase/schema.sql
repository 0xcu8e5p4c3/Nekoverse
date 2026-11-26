create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  telegram_id bigint not null unique,
  username text,
  first_name text,
  last_name text,
  language_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  content_type text not null check (content_type in ('anime', 'donghua', 'manga', 'manhwa', 'manhua')),
  provider text not null,
  content_id text not null,
  title text not null,
  cover_url text,
  created_at timestamptz not null default now(),
  unique (user_id, content_type, provider, content_id)
);

create table if not exists public.watch_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider text not null,
  content_id text not null,
  episode_id text not null,
  content_title text,
  episode_title text,
  cover_url text,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, content_id, episode_id)
);

create table if not exists public.read_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider text not null,
  content_id text not null,
  chapter_id text not null,
  content_title text,
  chapter_title text,
  cover_url text,
  page_number integer not null default 1 check (page_number >= 1),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, content_id, chapter_id)
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  autoplay boolean not null default false,
  preferred_quality text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists bookmarks_user_created_idx on public.bookmarks(user_id, created_at desc);
create index if not exists watch_history_user_updated_idx on public.watch_history(user_id, updated_at desc);
create index if not exists read_history_user_updated_idx on public.read_history(user_id, updated_at desc);

alter table public.users enable row level security;
alter table public.bookmarks enable row level security;
alter table public.watch_history enable row level security;
alter table public.read_history enable row level security;
alter table public.user_settings enable row level security;

-- All user-data access is performed by the trusted backend using the service role.
-- No anon/authenticated direct table access is granted by this MVP.
revoke all on public.users from anon, authenticated;
revoke all on public.bookmarks from anon, authenticated;
revoke all on public.watch_history from anon, authenticated;
revoke all on public.read_history from anon, authenticated;
revoke all on public.user_settings from anon, authenticated;
