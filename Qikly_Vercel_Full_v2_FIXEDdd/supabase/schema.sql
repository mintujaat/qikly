-- VEXION Stream Pro — Supabase PostgreSQL Schema
-- Safe for both fresh and existing Supabase databases.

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
alter table public.access_codes add column if not exists buyer_name text default '';
alter table public.access_codes add column if not exists buyer_email text default '';
alter table public.access_codes add column if not exists buyer_phone text default '';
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
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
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

create table if not exists public.movie_categories (
  id text primary key,
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id text primary key,
  title text not null,
  description text default '',
  category text not null default 'Featured',
  trending_rank integer not null default 0,
  duration text default '',
  release_year text default '',
  poster_url text default '',
  video_key text default '',
  video_url text default '',
  active boolean not null default true,
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.movies add column if not exists trending_rank integer not null default 0;
alter table public.movies add column if not exists duration text default '';
alter table public.movies add column if not exists release_year text default '';
alter table public.movies add column if not exists poster_url text default '';
alter table public.movies add column if not exists video_key text default '';
alter table public.movies add column if not exists video_url text default '';
alter table public.movies add column if not exists active boolean not null default true;
alter table public.movies add column if not exists views integer not null default 0;

create table if not exists public.movie_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_codes_status on public.access_codes(status);
create index if not exists idx_movies_active on public.movies(active, created_at desc);
create index if not exists idx_code_orders_rzp on public.code_orders(razorpay_order_id);
