-- ============================================================================
-- SmartServe Security: Row Level Security (RLS), Updated Triggers & Realtime
-- ============================================================================

create or replace function public.auth_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_super_admin = true
  );
$$;

create or replace function public.auth_member_role(p_restaurant_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select r.code
  from public.restaurant_members rm
  join public.roles r on r.id = rm.role_id
  where rm.restaurant_id = p_restaurant_id
    and rm.profile_id = auth.uid()
    and rm.is_active = true
  limit 1;
$$;

create or replace function public.auth_has_restaurant_role(p_restaurant_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.auth_is_super_admin()
    or (public.auth_member_role(p_restaurant_id) = any(p_roles));
$$;

-- Enable RLS across all core operational tables
alter table public.subscription_plans enable row level security;
alter table public.restaurants        enable row level security;
alter table public.roles              enable row level security;
alter table public.profiles           enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.tables             enable row level security;
alter table public.table_sessions     enable row level security;
alter table public.guest_sessions     enable row level security;
alter table public.menu_categories    enable row level security;
alter table public.menu_items         enable row level security;
alter table public.orders             enable row level security;
alter table public.order_courses      enable row level security;
alter table public.order_items        enable row level security;
alter table public.waiter_assignments enable row level security;
alter table public.table_devices      enable row level security;
alter table public.service_requests   enable row level security;
alter table public.bills              enable row level security;
alter table public.payments           enable row level security;
alter table public.notifications      enable row level security;
alter table public.audit_logs         enable row level security;

-- Reference tables readable to authenticated users
drop policy if exists "plans readable" on public.subscription_plans;
create policy "plans readable" on public.subscription_plans
  for select using (is_active = true or public.auth_is_super_admin());

drop policy if exists "roles readable" on public.roles;
create policy "roles readable" on public.roles
  for select to authenticated using (true);

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.auth_is_super_admin());

drop policy if exists "tenant restaurants select" on public.restaurants;
create policy "tenant restaurants select" on public.restaurants
  for select to authenticated
  using (
    public.auth_is_super_admin()
    or public.auth_member_role(id) is not null
  );

drop policy if exists "tenant members select" on public.restaurant_members;
create policy "tenant members select" on public.restaurant_members
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager'])
  );

-- Menu is readable inside tenant; public QR menu reads go through Express API
drop policy if exists "tenant menu categories select" on public.menu_categories;
create policy "tenant menu categories select" on public.menu_categories
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null or public.auth_is_super_admin());

drop policy if exists "tenant menu items select" on public.menu_items;
create policy "tenant menu items select" on public.menu_items
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null or public.auth_is_super_admin());

-- Operational tables: zero anonymous SELECT access!
-- Staff read only within their active restaurant membership.
drop policy if exists "staff tables select" on public.tables;
create policy "staff tables select" on public.tables
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff table_sessions select" on public.table_sessions;
create policy "staff table_sessions select" on public.table_sessions
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff orders select" on public.orders;
create policy "staff orders select" on public.orders
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff order_courses select" on public.order_courses;
create policy "staff order_courses select" on public.order_courses
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff order_items select" on public.order_items;
create policy "staff order_items select" on public.order_items
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff waiter_assignments select" on public.waiter_assignments;
create policy "staff waiter_assignments select" on public.waiter_assignments
  for select to authenticated
  using (public.auth_member_role(restaurant_id) is not null);

drop policy if exists "staff service_requests select" on public.service_requests;
create policy "staff service_requests select" on public.service_requests
  for select to authenticated
  using (
    public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager','chef'])
    or (
      public.auth_member_role(restaurant_id) = 'waiter'
      and assigned_waiter_id in (
        select id from public.restaurant_members where profile_id = auth.uid() and is_active = true
      )
    )
  );

drop policy if exists "staff bills select" on public.bills;
create policy "staff bills select" on public.bills
  for select to authenticated
  using (public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager','waiter']));

drop policy if exists "staff payments select" on public.payments;
create policy "staff payments select" on public.payments
  for select to authenticated
  using (public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager','waiter']));

drop policy if exists "admin devices select" on public.table_devices;
create policy "admin devices select" on public.table_devices
  for select to authenticated
  using (public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager']));

drop policy if exists "member notifications select" on public.notifications;
create policy "member notifications select" on public.notifications
  for select to authenticated
  using (
    public.auth_member_role(restaurant_id) is not null
    and (
      recipient_member_id is null
      or recipient_member_id in (
        select id from public.restaurant_members where profile_id = auth.uid() and is_active = true
      )
    )
  );

drop policy if exists "admin audit_logs select" on public.audit_logs;
create policy "admin audit_logs select" on public.audit_logs
  for select to authenticated
  using (
    public.auth_is_super_admin()
    or public.auth_has_restaurant_role(restaurant_id, array['hotel_admin','restaurant_admin','manager'])
  );

-- updated_at trigger attachment for operational tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'subscription_plans', 'restaurants', 'profiles', 'restaurant_members',
    'tables', 'table_sessions', 'menu_categories', 'menu_items',
    'orders', 'order_courses', 'order_items', 'waiter_assignments',
    'table_devices', 'service_requests', 'bills', 'payments'
  ] loop
    execute format('drop trigger if exists trg_%I_updated on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated before update on public.%I for each row execute function public.set_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- Enroll operational tables in Supabase Realtime publication
do $$
declare
  rt_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach rt_table in array array[
      'tables', 'table_sessions', 'orders', 'order_courses',
      'order_items', 'service_requests', 'bills', 'payments', 'notifications'
    ] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I;', rt_table);
      exception when duplicate_object then
        null;
      end;
    end loop;
  end if;
end $$;
