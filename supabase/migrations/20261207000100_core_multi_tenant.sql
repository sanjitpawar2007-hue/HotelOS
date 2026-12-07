-- ============================================================================
-- SmartServe / HotelOS Core Multi-Tenant Schema (Part 1: Tenants, Roles, Staff)
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.subscription_plans (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique check (code in ('starter', 'growth', 'enterprise')),
  name                text not null,
  monthly_price_cents integer not null check (monthly_price_cents >= 0),
  setup_fee_cents     integer not null default 0 check (setup_fee_cents >= 0),
  max_tables          integer not null check (max_tables > 0),
  max_staff           integer not null check (max_staff > 0),
  features            jsonb not null default '[]'::jsonb,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table if not exists public.restaurants (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  slug                   text not null unique,
  logo_url               text,
  hero_image_url         text,
  welcome_message        text not null default '',
  receipt_header         text not null default 'Printable Guest Receipt',
  currency               text not null default 'INR',
  tax_rate_percent       numeric(5,2) not null default 5.00 check (tax_rate_percent >= 0),
  service_charge_percent numeric(5,2) not null default 0.00 check (service_charge_percent >= 0),
  gst_number             text,
  address                text,
  phone                  text,
  timezone               text not null default 'Asia/Kolkata',
  status                 text not null default 'active'
                           check (status in ('active', 'suspended', 'onboarding')),
  subscription_plan_id   uuid references public.subscription_plans(id) on delete restrict,
  subscription_status    text not null default 'active'
                           check (subscription_status in ('trial', 'active', 'past_due', 'cancelled')),
  is_demo                boolean not null default false,
  settings               jsonb not null default '{}'::jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists idx_restaurants_status on public.restaurants (status);

create table if not exists public.roles (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique
                check (code in ('super_admin', 'hotel_admin', 'restaurant_admin', 'manager', 'chef', 'waiter')),
  name        text not null,
  description text not null default '',
  permissions jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  full_name      text not null,
  email          text not null unique,
  phone          text,
  avatar_url     text,
  is_super_admin boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.restaurant_members (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  profile_id    uuid not null references public.profiles(id) on delete cascade,
  role_id       uuid not null references public.roles(id) on delete restrict,
  staff_code    text not null,
  is_active     boolean not null default true,
  is_online     boolean not null default false,
  last_seen_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (restaurant_id, profile_id)
);

create index if not exists idx_restaurant_members_online
  on public.restaurant_members (restaurant_id, is_online)
  where is_active = true;

insert into public.roles (code, name, description, permissions) values
  ('super_admin', 'Super Admin', 'Platform operator across all tenants', '["platform:*"]'::jsonb),
  ('hotel_admin', 'Hotel Admin', 'Property owner and full tenant administrator', '["tenant:*"]'::jsonb),
  ('restaurant_admin', 'Restaurant Admin', 'Full restaurant tenant administrator', '["tenant:*"]'::jsonb),
  ('manager', 'Floor Manager', 'Floor, orders, menu, staff routing, billing & analytics', '["ops:*"]'::jsonb),
  ('chef', 'Kitchen Chef', 'Kitchen Display System and course preparation', '["kds:*"]'::jsonb),
  ('waiter', 'Service Waiter', 'Assigned table service requests and verbal orders', '["service:*"]'::jsonb)
on conflict (code) do nothing;

insert into public.subscription_plans (id, code, name, monthly_price_cents, setup_fee_cents, max_tables, max_staff, features) values
  ('00000000-0000-4000-8000-000000000101', 'starter', 'Starter Hospitality', 4900, 20000, 15, 10, '["QR Table Ordering","KDS Lite","Digital Billing","Basic Analytics"]'::jsonb),
  ('00000000-0000-4000-8000-000000000102', 'growth', 'Growth Hospitality', 11900, 25000, 50, 40, '["Course Priority Engine","Waiter PWA Routing","Live Analytics","Hardware Bridge"]'::jsonb),
  ('00000000-0000-4000-8000-000000000103', 'enterprise', 'Enterprise Chain', 24900, 50000, 200, 150, '["Multi-Outlet Sync","Custom API Integration","Dedicated SLA","Role Audit Exports"]'::jsonb)
on conflict (code) do nothing;
