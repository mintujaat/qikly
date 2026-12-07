-- Qikly Shop — Master E-Commerce PostgreSQL Schema (Supabase)
-- Run this complete script in your Supabase SQL Editor before deploying.

create table if not exists public.users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text default '',
  google_sub text default '',
  auth_provider text default 'email',
  email_verified boolean not null default false,
  phone text default '',
  profile_image text default '',
  referral_code text unique,
  referred_by text default '',
  role text not null default 'customer',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.password_resets (
  token text primary key,
  uid text not null references public.users(id) on delete cascade,
  email text not null,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text not null unique,
  parent_id text default '',
  image_url text default '',
  description text default '',
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  title text not null,
  slug text default '',
  sku text default '',
  brand text default 'Qikly',
  category_id text default '',
  category text not null default 'Deals',
  subcategory text default '',
  badge text not null default 'TRENDING',
  amount integer not null,
  mrp integer not null default 0,
  stock integer not null default 50,
  low_stock_threshold integer not null default 5,
  delivery_text text not null default 'Free Express Delivery',
  image_url text not null,
  gallery jsonb not null default '[]'::jsonb,
  description text default '',
  highlights jsonb not null default '[]'::jsonb,
  specifications jsonb not null default '[]'::jsonb,
  variants jsonb not null default '{"sizes":[],"colors":[]}'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  is_trending boolean not null default false,
  is_bestseller boolean not null default false,
  is_new_arrival boolean not null default true,
  avg_rating numeric(3,2) not null default 4.5,
  review_count integer not null default 0,
  active boolean not null default true,
  sort_order bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  product_id text not null,
  size text default '',
  color text default '',
  qty integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.wishlist_items (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  unique (uid, product_id)
);

create table if not exists public.addresses (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  pincode text not null,
  line1 text not null,
  line2 text default '',
  city text not null,
  state text not null,
  landmark text default '',
  address_type text not null default 'Home',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  code text primary key,
  type text not null default 'percent',
  value integer not null default 10,
  min_cart integer not null default 0,
  max_discount integer not null default 0,
  usage_limit integer not null default 0,
  used_count integer not null default 0,
  per_user_limit integer not null default 1,
  first_order_only boolean not null default false,
  category text default '',
  product_id text default '',
  starts_at timestamptz,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.coupon_usage (
  id text primary key,
  code text not null,
  uid text default '',
  order_id text not null,
  discount_amount integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  order_number text not null unique,
  uid text default '',
  guest_email text default '',
  guest_name text default '',
  guest_phone text default '',
  address_snapshot jsonb not null default '{}'::jsonb,
  shipping_method text not null default 'standard',
  payment_method text not null default 'razorpay',
  payment_status text not null default 'pending',
  razorpay_order_id text default '',
  razorpay_payment_id text default '',
  subtotal integer not null default 0,
  discount_amount integer not null default 0,
  coupon_code text default '',
  shipping_fee integer not null default 0,
  tax_amount integer not null default 0,
  total_amount integer not null default 0,
  order_status text not null default 'Order Placed',
  tracking_number text default '',
  courier_name text default '',
  timeline jsonb not null default '[]'::jsonb,
  cancel_reason text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  product_id text not null,
  product_title text not null,
  image_url text default '',
  sku text default '',
  size text default '',
  color text default '',
  unit_price integer not null,
  qty integer not null default 1,
  line_total integer not null
);

create table if not exists public.payments (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  uid text default '',
  provider text not null default 'razorpay',
  razorpay_order_id text default '',
  razorpay_payment_id text default '',
  amount integer not null,
  currency text not null default 'INR',
  status text not null default 'created',
  raw_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id text primary key,
  product_id text not null,
  uid text not null references public.users(id) on delete cascade,
  user_name text not null,
  rating integer not null check (rating between 1 and 5),
  title text default '',
  comment text not null,
  images jsonb not null default '[]'::jsonb,
  verified_purchase boolean not null default false,
  status text not null default 'approved',
  reported_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.product_questions (
  id text primary key,
  product_id text not null,
  uid text default '',
  user_name text not null,
  question text not null,
  answer text default '',
  answered_by text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.return_requests (
  id text primary key,
  order_id text not null references public.orders(id) on delete cascade,
  uid text default '',
  reason text not null,
  details text default '',
  type text not null default 'return',
  status text not null default 'pending',
  refund_amount integer not null default 0,
  refund_status text not null default 'pending',
  admin_note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id text primary key,
  uid text not null references public.users(id) on delete cascade,
  type text not null default 'info',
  title text not null,
  message text not null,
  is_read boolean not null default false,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id text primary key,
  name text not null,
  email text not null,
  phone text default '',
  subject text default '',
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id text primary key,
  actor text not null default 'admin',
  action text not null,
  target text default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_users_email on public.users(email);
create index if not exists idx_products_cat on public.products(category, active);
create index if not exists idx_cart_uid on public.cart_items(uid);
create index if not exists idx_wish_uid on public.wishlist_items(uid);
create index if not exists idx_addr_uid on public.addresses(uid);
create index if not exists idx_orders_uid on public.orders(uid, created_at desc);
create index if not exists idx_orders_num on public.orders(order_number);
create index if not exists idx_order_items_oid on public.order_items(order_id);
create index if not exists idx_reviews_pid on public.reviews(product_id, status);
create index if not exists idx_questions_pid on public.product_questions(product_id);
create index if not exists idx_notif_uid on public.notifications(uid, created_at desc);
