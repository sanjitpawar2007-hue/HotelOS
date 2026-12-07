-- ============================================================================
-- SmartServe Core Schema (Part 3: Course-Aware Orders & Kitchen Queue)
-- ============================================================================

create table if not exists public.orders (
  id                     uuid primary key default gen_random_uuid(),
  restaurant_id          uuid not null references public.restaurants(id) on delete cascade,
  table_id               uuid not null references public.tables(id) on delete restrict,
  table_session_id       uuid not null references public.table_sessions(id) on delete restrict,
  guest_session_id       uuid references public.guest_sessions(id) on delete set null,
  guest_display_name     text not null default 'Guest',
  placed_by_role         text not null default 'guest' check (placed_by_role in ('guest', 'waiter', 'manager')),
  order_number           text not null,
  idempotency_key        text,
  status                 text not null default 'received'
                           check (status in ('received', 'accepted', 'preparing', 'partially_ready', 'ready', 'served', 'completed', 'cancelled')),
  subtotal               numeric(12,2) not null default 0 check (subtotal >= 0),
  tax_amount             numeric(12,2) not null default 0 check (tax_amount >= 0),
  total_amount           numeric(12,2) not null default 0 check (total_amount >= 0),
  estimated_prep_minutes integer not null default 15 check (estimated_prep_minutes > 0),
  estimated_ready_at     timestamptz not null default (now() + interval '15 minutes'),
  special_notes          text,
  accepted_at            timestamptz,
  accepted_by            uuid references public.restaurant_members(id) on delete set null,
  ready_at               timestamptz,
  served_at              timestamptz,
  cancelled_at           timestamptz,
  cancellation_reason    text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create unique index if not exists idx_orders_idempotency
  on public.orders (restaurant_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists idx_orders_kds_queue
  on public.orders (restaurant_id, status, created_at desc);

create index if not exists idx_orders_table_session
  on public.orders (table_session_id, created_at desc);

create table if not exists public.order_courses (
  id                     uuid primary key default gen_random_uuid(),
  restaurant_id          uuid not null references public.restaurants(id) on delete cascade,
  order_id               uuid not null references public.orders(id) on delete cascade,
  course_type            text not null check (course_type in ('starters', 'main_course', 'desserts')),
  priority_rank          smallint not null check (priority_rank in (1, 2, 3)),
  status                 text not null default 'pending'
                           check (status in ('pending', 'held', 'released', 'preparing', 'ready', 'served', 'cancelled')),
  release_mode           text not null default 'immediate'
                           check (release_mode in ('immediate', 'hold_until_previous_ready', 'customer_requested', 'manual_chef')),
  estimated_prep_minutes integer not null default 15 check (estimated_prep_minutes > 0),
  estimated_ready_at     timestamptz,
  released_at            timestamptz,
  released_by_type       text check (released_by_type in ('system', 'customer', 'chef', 'manager')),
  started_at             timestamptz,
  ready_at               timestamptz,
  served_at              timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (order_id, course_type)
);

create index if not exists idx_order_courses_queue
  on public.order_courses (restaurant_id, status, priority_rank);

create table if not exists public.order_items (
  id                    uuid primary key default gen_random_uuid(),
  restaurant_id         uuid not null references public.restaurants(id) on delete cascade,
  order_id              uuid not null references public.orders(id) on delete cascade,
  order_course_id       uuid not null references public.order_courses(id) on delete cascade,
  menu_item_id          uuid not null references public.menu_items(id) on delete restrict,
  item_name_snapshot    text not null,
  unit_price_snapshot   numeric(12,2) not null check (unit_price_snapshot >= 0),
  dietary_type_snapshot text not null check (dietary_type_snapshot in ('veg', 'non_veg', 'vegan', 'egg')),
  prep_time_snapshot    integer not null check (prep_time_snapshot > 0),
  quantity              integer not null check (quantity > 0),
  special_instructions  text,
  status                text not null default 'pending'
                          check (status in ('pending', 'preparing', 'ready', 'served', 'cancelled')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_order_items_course
  on public.order_items (order_course_id);
