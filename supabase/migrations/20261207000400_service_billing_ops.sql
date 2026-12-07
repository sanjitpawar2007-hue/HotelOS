-- ============================================================================
-- SmartServe Core Schema (Part 4: Waiters, Hardware, Billing, Notifications, Audit)
-- ============================================================================

create table if not exists public.waiter_assignments (
  id               uuid primary key default gen_random_uuid(),
  restaurant_id    uuid not null references public.restaurants(id) on delete cascade,
  table_id         uuid not null references public.tables(id) on delete cascade,
  waiter_member_id uuid not null references public.restaurant_members(id) on delete cascade,
  shift_label      text not null default 'General shift',
  is_primary       boolean not null default true,
  is_active        boolean not null default true,
  assigned_by      uuid references public.restaurant_members(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create unique index if not exists idx_primary_waiter_per_table
  on public.waiter_assignments (table_id)
  where is_primary = true and is_active = true;

create table if not exists public.table_devices (
  id                uuid primary key default gen_random_uuid(),
  restaurant_id     uuid not null references public.restaurants(id) on delete cascade,
  table_id          uuid not null references public.tables(id) on delete cascade,
  device_uid        text not null unique,
  api_key_hash      text not null,
  firmware_version  text not null default 'v1.0.0',
  button_mapping    jsonb not null default '{"button_1":"water","button_2":"extra_roti","button_3":"call_waiter","button_4":"other"}'::jsonb,
  last_heartbeat_at timestamptz,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.service_requests (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants(id) on delete cascade,
  table_id           uuid not null references public.tables(id) on delete restrict,
  table_session_id   uuid references public.table_sessions(id) on delete set null,
  guest_session_id   uuid references public.guest_sessions(id) on delete set null,
  request_type       text not null check (request_type in ('water', 'extra_roti', 'papad', 'call_waiter', 'other')),
  quantity           integer check (quantity is null or quantity > 0),
  notes              text,
  source             text not null default 'customer_app'
                       check (source in ('customer_app', 'hardware_button', 'hardware_simulation', 'manager')),
  is_simulated       boolean not null default false,
  hardware_device_id uuid references public.table_devices(id) on delete set null,
  assigned_waiter_id uuid references public.restaurant_members(id) on delete set null,
  status             text not null default 'new'
                       check (status in ('new', 'accepted', 'in_progress', 'completed', 'cancelled')),
  idempotency_key    text,
  accepted_at        timestamptz,
  in_progress_at     timestamptz,
  completed_at       timestamptz,
  completed_by       uuid references public.restaurant_members(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create unique index if not exists idx_service_requests_idempotency
  on public.service_requests (restaurant_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists idx_service_requests_waiter
  on public.service_requests (restaurant_id, assigned_waiter_id, status, created_at desc);

create table if not exists public.bills (
  id                    uuid primary key default gen_random_uuid(),
  restaurant_id         uuid not null references public.restaurants(id) on delete cascade,
  table_session_id      uuid not null unique references public.table_sessions(id) on delete restrict,
  bill_number           text not null,
  subtotal              numeric(12,2) not null default 0 check (subtotal >= 0),
  tax_amount            numeric(12,2) not null default 0 check (tax_amount >= 0),
  service_charge_amount numeric(12,2) not null default 0 check (service_charge_amount >= 0),
  discount_amount       numeric(12,2) not null default 0 check (discount_amount >= 0),
  discount_reason       text,
  final_amount          numeric(12,2) not null default 0 check (final_amount >= 0),
  status                text not null default 'open'
                          check (status in ('open', 'pending_payment', 'partially_paid', 'paid', 'void')),
  generated_by          uuid references public.restaurant_members(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (restaurant_id, bill_number)
);

create table if not exists public.payments (
  id                   uuid primary key default gen_random_uuid(),
  restaurant_id        uuid not null references public.restaurants(id) on delete cascade,
  bill_id              uuid not null references public.bills(id) on delete restrict,
  table_session_id     uuid not null references public.table_sessions(id) on delete restrict,
  method               text not null check (method in ('cash', 'upi', 'card', 'online_gateway')),
  amount               numeric(12,2) not null check (amount > 0),
  status               text not null default 'initiated'
                         check (status in ('initiated', 'pending_verification', 'verified', 'failed', 'refunded')),
  provider             text not null default 'manual_pos',
  provider_reference   text,
  verified_by          uuid references public.restaurant_members(id) on delete set null,
  verified_at          timestamptz,
  verification_payload jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists idx_payments_bill_status
  on public.payments (bill_id, status);

create table if not exists public.notifications (
  id                  uuid primary key default gen_random_uuid(),
  restaurant_id       uuid not null references public.restaurants(id) on delete cascade,
  recipient_member_id uuid references public.restaurant_members(id) on delete cascade,
  target_role         text,
  type                text not null,
  title               text not null,
  body                text not null,
  entity_type         text,
  entity_id           uuid,
  is_read             boolean not null default false,
  read_at             timestamptz,
  created_at          timestamptz not null default now()
);

create index if not exists idx_notifications_recipient
  on public.notifications (recipient_member_id, is_read, created_at desc);

create table if not exists public.audit_logs (
  id               uuid primary key default gen_random_uuid(),
  restaurant_id    uuid references public.restaurants(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  actor_name       text not null default 'System',
  actor_role       text not null,
  action           text not null,
  entity_type      text not null,
  entity_id        uuid,
  metadata         jsonb not null default '{}'::jsonb,
  ip_address       inet,
  created_at       timestamptz not null default now()
);

create index if not exists idx_audit_logs_restaurant_time
  on public.audit_logs (restaurant_id, created_at desc);
