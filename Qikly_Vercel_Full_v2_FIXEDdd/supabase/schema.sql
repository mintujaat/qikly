-- VEXION OTT Master — Supabase PostgreSQL Schema (No Customer Accounts)
-- Idempotent: safe on both fresh and existing databases.

create table if not exists public.ott_categories (
  id text primary key,
  name text not null unique,
  slug text not null unique,
  sort_order integer not null default 0,
  is_kids boolean not null default false,
  active boolean not null default true
);

create table if not exists public.movies (
  id text primary key,
  title text not null,
  description text default '',
  release_year text default '2026',
  duration text default '',
  genres jsonb not null default '["Drama"]'::jsonb,
  language text default 'Hindi',
  audio_languages jsonb not null default '["Hindi","English"]'::jsonb,
  subtitle_tracks jsonb not null default '[]'::jsonb,
  age_rating text default 'U/A 13+',
  video_quality text default '1080p Full HD',
  cast_members jsonb not null default '[]'::jsonb,
  director text default '',
  production text default '',
  imdb_rating text default '',
  poster_url text default '',
  landscape_url text default '',
  hero_url text default '',
  trailer_url text default '',
  video_key text default '',
  video_url text default '',
  hls_url text default '',
  stream_provider text default 'r2',
  processing_status text default 'ready',
  license_info text default 'Original / Licensed',
  license_expires_at timestamptz,
  is_featured boolean not null default false,
  is_trending boolean not null default false,
  is_original boolean not null default false,
  is_award_winning boolean not null default false,
  is_kids boolean not null default false,
  downloadable boolean not null default false,
  trending_rank integer not null default 0,
  views integer not null default 0,
  likes integer not null default 0,
  dislikes integer not null default 0,
  avg_rating numeric(3,2) not null default 4.5,
  rating_count integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.series (
  id text primary key,
  title text not null,
  description text default '',
  content_type text not null default 'series',
  release_year text default '2026',
  genres jsonb not null default '["Drama"]'::jsonb,
  language text default 'Hindi',
  audio_languages jsonb not null default '["Hindi","English"]'::jsonb,
  subtitle_languages jsonb not null default '["English","Hindi"]'::jsonb,
  age_rating text default 'U/A 16+',
  cast_members jsonb not null default '[]'::jsonb,
  director text default '',
  poster_url text default '',
  banner_url text default '',
  trailer_url text default '',
  is_featured boolean not null default false,
  is_trending boolean not null default false,
  is_original boolean not null default false,
  is_kids boolean not null default false,
  trending_rank integer not null default 0,
  views integer not null default 0,
  avg_rating numeric(3,2) not null default 4.6,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.seasons (
  id text primary key,
  series_id text not null references public.series(id) on delete cascade,
  season_number integer not null default 1,
  title text default '',
  description text default '',
  release_year text default '2026',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.episodes (
  id text primary key,
  series_id text not null references public.series(id) on delete cascade,
  season_id text not null references public.seasons(id) on delete cascade,
  season_number integer not null default 1,
  episode_number integer not null default 1,
  title text not null,
  description text default '',
  duration text default '42m',
  duration_seconds integer not null default 2520,
  release_date text default '',
  thumbnail_url text default '',
  video_key text default '',
  video_url text default '',
  hls_url text default '',
  subtitle_tracks jsonb not null default '[]'::jsonb,
  intro_start integer not null default 0,
  intro_end integer not null default 45,
  recap_end integer not null default 0,
  views integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.content_ratings (
  id text primary key,
  content_type text not null,
  content_id text not null,
  device_id text not null,
  reaction text default '',
  stars integer default 0,
  comment text default '',
  status text not null default 'approved',
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id text primary key,
  title text not null,
  message text not null,
  type text not null default 'release',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.watch_sessions (
  id text primary key,
  content_type text not null,
  content_id text not null,
  device_type text default 'mobile',
  watch_seconds integer not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.access_codes (
  code text primary key,
  valid_days integer not null default 1,
  status text not null default 'active',
  source text not null default 'admin',
  buyer_name text default '',
  buyer_email text default '',
  buyer_phone text default '',
  amount_paid integer not null default 0,
  payment_id text default '',
  activated_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.access_codes add column if not exists valid_days integer not null default 1;
alter table public.access_codes add column if not exists status text not null default 'active';
alter table public.access_codes add column if not exists source text not null default 'admin';
alter table public.access_codes add column if not exists amount_paid integer not null default 0;
alter table public.access_codes add column if not exists payment_id text default '';
alter table public.access_codes add column if not exists activated_at timestamptz;
alter table public.access_codes add column if not exists expires_at timestamptz;

create table if not exists public.code_plans (
  id text primary key,
  title text not null,
  valid_days integer not null default 1,
  price integer not null default 29,
  badge text default '',
  description text default '',
  active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.code_orders (
  id text primary key,
  plan_id text not null,
  valid_days integer not null default 1,
  amount integer not null,
  buyer_name text default '',
  buyer_email text default '',
  buyer_phone text default '',
  razorpay_order_id text default '',
  razorpay_payment_id text default '',
  generated_code text default '',
  status text not null default 'created',
  created_at timestamptz not null default now()
);

create table if not exists public.admin_activity_logs (
  id text primary key,
  action text not null,
  target text default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ott_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_movies_active on public.movies(active, created_at desc);
create index if not exists idx_series_active on public.series(active, created_at desc);
create index if not exists idx_episodes_series on public.episodes(series_id, season_number, episode_number);
create index if not exists idx_ratings_content on public.content_ratings(content_id, status);
create index if not exists idx_codes_status on public.access_codes(status);

-- Ensure columns exist on pre-existing movies, series, and episodes tables
alter table public.movies add column if not exists release_year text default '2026';
alter table public.movies add column if not exists duration text default '';
alter table public.movies add column if not exists genres jsonb not null default '["Drama"]'::jsonb;
alter table public.movies add column if not exists language text default 'Hindi';
alter table public.movies add column if not exists audio_languages jsonb not null default '["Hindi","English"]'::jsonb;
alter table public.movies add column if not exists subtitle_tracks jsonb not null default '[]'::jsonb;
alter table public.movies add column if not exists age_rating text default 'U/A 13+';
alter table public.movies add column if not exists video_quality text default '1080p Full HD';
alter table public.movies add column if not exists cast_members jsonb not null default '[]'::jsonb;
alter table public.movies add column if not exists director text default '';
alter table public.movies add column if not exists production text default '';
alter table public.movies add column if not exists imdb_rating text default '';
alter table public.movies add column if not exists poster_url text default '';
alter table public.movies add column if not exists landscape_url text default '';
alter table public.movies add column if not exists hero_url text default '';
alter table public.movies add column if not exists trailer_url text default '';
alter table public.movies add column if not exists video_key text default '';
alter table public.movies add column if not exists video_url text default '';
alter table public.movies add column if not exists hls_url text default '';
alter table public.movies add column if not exists stream_provider text default 'r2';
alter table public.movies add column if not exists processing_status text default 'ready';
alter table public.movies add column if not exists license_info text default 'Original / Licensed';
alter table public.movies add column if not exists license_expires_at timestamptz;
alter table public.movies add column if not exists is_featured boolean not null default false;
alter table public.movies add column if not exists is_trending boolean not null default false;
alter table public.movies add column if not exists is_original boolean not null default false;
alter table public.movies add column if not exists is_award_winning boolean not null default false;
alter table public.movies add column if not exists is_kids boolean not null default false;
alter table public.movies add column if not exists downloadable boolean not null default false;
alter table public.movies add column if not exists trending_rank integer not null default 0;
alter table public.movies add column if not exists views integer not null default 0;
alter table public.movies add column if not exists likes integer not null default 0;
alter table public.movies add column if not exists dislikes integer not null default 0;
alter table public.movies add column if not exists avg_rating numeric(3,2) not null default 4.5;
alter table public.movies add column if not exists rating_count integer not null default 0;
alter table public.movies add column if not exists active boolean not null default true;
alter table public.movies add column if not exists updated_at timestamptz not null default now();
