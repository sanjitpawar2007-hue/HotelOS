-- ============================================================================
-- HotelOS platform billing — Model 1
-- ----------------------------------------------------------------------------
-- The hotel keeps its guest revenue and pays HotelOS a monthly platform fee of
-- 5% of that month's verified revenue, plus 18% GST on the fee. HotelOS never
-- holds guest funds in this model.
--
-- Correctness guarantees:
--   * fee is computed from the DB (hotel_monthly_revenue), never from a client
--   * one invoice per (hotel_id, period_start) — safe to re-run the monthly job
--   * append-only ledger + webhook audit table for reconciliation
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Revenue source the monthly job reads from.
-- The app writes one row per verified payment / booking. Keeping this separate
-- means the platform fee is always derived from database truth.
-- ---------------------------------------------------------------------------
create table if not exists public.hotel_revenue_entries (
  id           uuid primary key default gen_random_uuid(),
  hotel_id     text not null,
  amount       numeric(14,2) not null check (amount >= 0),
  currency     text not null default 'INR',
  source       text not null default 'pos',                     -- pos | booking | manual
  status       text not null default 'verified'
                 check (status in ('pending','verified','refunded')),
  occurred_at  timestamptz not null,
  -- Stable business key of the payment (e.g. bill id). Makes the revenue feed
  -- idempotent so a retried write can never inflate the monthly fee.
  external_ref text,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index if not exists idx_revenue_hotel_time
  on public.hotel_revenue_entries (hotel_id, occurred_at);

create unique index if not exists idx_revenue_external_ref
  on public.hotel_revenue_entries (hotel_id, external_ref)
  where external_ref is not null;

-- Server-side revenue aggregate used to compute the 5% fee.
create or replace function public.hotel_monthly_revenue(
  p_hotel_id text,
  p_start    date,
  p_end      date
)
returns numeric
language sql
stable
as $$
  select coalesce(sum(amount), 0)::numeric
  from public.hotel_revenue_entries
  where hotel_id = p_hotel_id
    and status = 'verified'
    and occurred_at >= p_start
    and occurred_at <  p_end;
$$;

-- ---------------------------------------------------------------------------
-- Per-hotel billing profile (one per hotel => multiple owners stay isolated).
-- Created by the billing-onboard function when an owner links their account.
-- ---------------------------------------------------------------------------
create table if not exists public.hotel_billing_profiles (
  id                    uuid primary key default gen_random_uuid(),
  hotel_id              text not null unique,
  owner_id              uuid references auth.users(id) on delete set null,
  business_name         text,
  billing_email         text not null,
  billing_phone         text,
  gstin                 text,
  razorpay_customer_id  text unique,
  payment_method_token  text,
  mandate_status        text not null default 'none'
                          check (mandate_status in ('none','active','failed')),
  mandate_max_amount    integer,           -- paise; ceiling for optional auto-debit
  status                text not null default 'active'
                          check (status in ('active','suspended')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- One platform invoice per hotel per month.
-- ---------------------------------------------------------------------------
create table if not exists public.platform_invoices (
  id                    uuid primary key default gen_random_uuid(),
  hotel_id              text not null,
  period_start          date not null,
  period_end            date not null,
  revenue_amount        numeric(14,2) not null default 0,
  fee_rate              numeric(6,4)  not null default 0.05,
  fee_amount            numeric(14,2) not null default 0,
  gst_rate              numeric(6,4)  not null default 0.18,
  gst_amount            numeric(14,2) not null default 0,
  total_amount          numeric(14,2) not null default 0,
  status                text not null default 'draft'
                          check (status in ('draft','issued','paid','failed','past_due','void')),
  razorpay_invoice_id   text unique,
  razorpay_payment_id   text,
  short_url             text,
  attempts              integer not null default 0,
  last_error            text,
  issued_at             timestamptz,
  paid_at               timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (hotel_id, period_start)       -- idempotency: one bill per hotel per month
);

create index if not exists idx_platform_invoices_hotel
  on public.platform_invoices (hotel_id, period_start desc);
create index if not exists idx_platform_invoices_status
  on public.platform_invoices (status);

-- ---------------------------------------------------------------------------
-- Append-only ledger for reconciliation and super-admin reporting.
-- ---------------------------------------------------------------------------
create table if not exists public.platform_billing_ledger (
  id          bigint generated always as identity primary key,
  invoice_id  uuid references public.platform_invoices(id) on delete cascade,
  hotel_id    text not null,
  event       text not null,   -- invoice_created | invoice_issued | payment_captured | payment_failed | manual_adjustment
  amount      numeric(14,2) not null default 0,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_ledger_hotel   on public.platform_billing_ledger (hotel_id);
create index if not exists idx_ledger_invoice on public.platform_billing_ledger (invoice_id);

-- ---------------------------------------------------------------------------
-- Webhook audit + dedupe. Razorpay can deliver the same event more than once.
-- ---------------------------------------------------------------------------
create table if not exists public.razorpay_webhook_events (
  id                 uuid primary key default gen_random_uuid(),
  razorpay_event_id  text unique,
  event_type         text not null,
  payload            jsonb not null,
  processed_at       timestamptz,
  created_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_billing_profiles_updated on public.hotel_billing_profiles;
create trigger trg_billing_profiles_updated
  before update on public.hotel_billing_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_platform_invoices_updated on public.platform_invoices;
create trigger trg_platform_invoices_updated
  before update on public.platform_invoices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: an owner can read their own hotel's billing data.
-- Edge Functions use the service-role key and bypass RLS for writes.
-- ---------------------------------------------------------------------------
alter table public.hotel_revenue_entries    enable row level security;
alter table public.hotel_billing_profiles   enable row level security;
alter table public.platform_invoices        enable row level security;
alter table public.platform_billing_ledger  enable row level security;
alter table public.razorpay_webhook_events  enable row level security;

drop policy if exists "owner reads own billing profile" on public.hotel_billing_profiles;
create policy "owner reads own billing profile"
  on public.hotel_billing_profiles for select
  using (owner_id = auth.uid());

drop policy if exists "owner reads own invoices" on public.platform_invoices;
create policy "owner reads own invoices"
  on public.platform_invoices for select
  using (
    hotel_id in (
      select hotel_id from public.hotel_billing_profiles where owner_id = auth.uid()
    )
  );

drop policy if exists "owner reads own ledger" on public.platform_billing_ledger;
create policy "owner reads own ledger"
  on public.platform_billing_ledger for select
  using (
    hotel_id in (
      select hotel_id from public.hotel_billing_profiles where owner_id = auth.uid()
    )
  );

drop policy if exists "owner reads own revenue" on public.hotel_revenue_entries;
create policy "owner reads own revenue"
  on public.hotel_revenue_entries for select
  using (
    hotel_id in (
      select hotel_id from public.hotel_billing_profiles where owner_id = auth.uid()
    )
  );

-- razorpay_webhook_events: service-role only (no policies => no anon/user access).
