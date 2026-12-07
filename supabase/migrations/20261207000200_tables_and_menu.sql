-- ============================================================================
-- SmartServe Core Schema (Part 2: Tables, Sessions, Guests, Menu)
-- ============================================================================

create table if not exists public.tables (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number  text not null,
  label         text not null,
  zone          text not null default 'Main Hall',
  capacity      integer not null default 4 check (capacity > 0),
  qr_token      text not null unique,
  qr_version    integer not null default 1 check (qr_version > 0),
  status        text not null default 'available'
                  check (status in ('available', 'occupied', 'reserved', 'cleaning', 'inactive')),
  pos_x         integer not null default 0,
  pos_y         integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (restaurant_id, table_number)
);

create index if not exists idx_tables_restaurant_status
  on public.tables (restaurant_id, status);

create table if not exists public.table_sessions (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references public.restaurants(id) on delete cascade,
  table_id       uuid not null references public.tables(id) on delete cascade,
  session_code   text not null,
  channel_secret text not null,
  status         text not null default 'active'
                   check (status in ('active', 'billing', 'closed', 'expired')),
  opened_at      timestamptz not null default now(),
  closed_at      timestamptz,
  closed_by      uuid references public.restaurant_members(id) on delete set null,
  guest_count    integer not null default 1 check (guest_count > 0),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Guarantees concurrent QR scans by multiple guests at the same table
-- never spawn duplicate active sessions.
create unique index if not exists idx_one_active_session_per_table
  on public.table_sessions (table_id)
  where status in ('active', 'billing');

create index if not exists idx_table_sessions_restaurant_status
  on public.table_sessions (restaurant_id, status);

create table if not exists public.guest_sessions (
  id                      uuid primary key default gen_random_uuid(),
  restaurant_id           uuid not null references public.restaurants(id) on delete cascade,
  table_session_id        uuid not null references public.table_sessions(id) on delete cascade,
  display_name            text not null,
  device_fingerprint_hash text,
  token_jti               uuid not null unique default gen_random_uuid(),
  last_active_at          timestamptz not null default now(),
  created_at              timestamptz not null default now()
);

create index if not exists idx_guest_sessions_table_session
  on public.guest_sessions (table_session_id);

create table if not exists public.menu_categories (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references public.restaurants(id) on delete cascade,
  name           text not null,
  slug           text not null,
  default_course text not null default 'main_course'
                   check (default_course in ('starters', 'main_course', 'desserts')),
  sort_order     integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (restaurant_id, slug)
);

create table if not exists public.menu_items (
  id                uuid primary key default gen_random_uuid(),
  restaurant_id     uuid not null references public.restaurants(id) on delete cascade,
  category_id       uuid not null references public.menu_categories(id) on delete restrict,
  name              text not null,
  description       text not null default '',
  price             numeric(12,2) not null check (price >= 0),
  image_url         text not null default '/images/menu/paneer-tikka.jpg',
  dietary_type      text not null default 'veg'
                      check (dietary_type in ('veg', 'non_veg', 'vegan', 'egg')),
  course_type       text not null default 'main_course'
                      check (course_type in ('starters', 'main_course', 'desserts')),
  prep_time_minutes integer not null default 15 check (prep_time_minutes > 0),
  is_available      boolean not null default true,
  is_featured       boolean not null default false,
  is_popular        boolean not null default false,
  sort_order        integer not null default 0,
  tags              text[] not null default '{}',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_menu_items_lookup
  on public.menu_items (restaurant_id, category_id, is_available);
