-- Qikly Shop — Supabase PostgreSQL Schema
-- Run this once in your Supabase SQL Editor before deploying.

create table if not exists public.users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text default '',
  google_sub text default '',
  auth_provider text default 'email',
  phone text default '',
  address text default '',
  profile_image text default '',
  referral_code text unique,
  referred_by text default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
  uid text primary key references public.users(id) on delete cascade,
  balance integer not null default 0,
  deposit_balance integer not null default 0,
  bonus_balance integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  title text not null,
  category text not null default 'Deals',
  badge text not null default 'TRENDING',
  amount integer not null,
  mrp integer not null default 0,
  stock integer not null default 50,
  delivery_text text not null default 'Free Express Delivery',
  image_url text not null,
  description text default '',
  active boolean not null default true,
  sort_order bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  product_id text not null,
  product_title text not null,
  image_url text default '',
  category text default 'Deals',
  amount integer not null,
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  type text not null,
  amount integer not null,
  status text not null default 'completed',
  title text not null,
  description text default '',
  reference_id text default '',
  payment_id text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  id text primary key,
  referrer_uid text not null references public.users(id) on delete cascade,
  referred_uid text not null references public.users(id) on delete cascade,
  referral_code text default '',
  reward_amount integer not null default 0,
  reward_paid boolean not null default false,
  status text not null default 'joined',
  created_at timestamptz not null default now(),
  reward_paid_at timestamptz
);

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users(email);
create index if not exists idx_users_ref on public.users(referral_code);
create index if not exists idx_orders_uid on public.orders(uid, created_at desc);
create index if not exists idx_tx_uid on public.transactions(uid, created_at desc);
create index if not exists idx_referrals_referrer on public.referrals(referrer_uid);
create index if not exists idx_products_active on public.products(active, sort_order);
