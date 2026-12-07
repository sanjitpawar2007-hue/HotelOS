# SmartServe / HotelOS — Setup, Supabase Migrations & Deployment Guide

## 1. Environment Variables

Never commit real `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code (`apps/web`).

### Root Backend (`apps/api`) — `.env`
Copy `.env.example` to `.env` and fill in:
- `PORT=4000`
- `NODE_ENV=production` (or `development`)
- `FRONTEND_ORIGIN=https://your-frontend-domain.com`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `GUEST_SESSION_JWT_SECRET` (random 32+ character secret for signing guest table QR session tokens)

### Frontend (`apps/web/.env`)
Copy `apps/web/.env.example` to `apps/web/.env` and fill in:
- `VITE_API_BASE_URL=https://your-api-domain.com/api/v1`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_USE_DEMO_PREVIEW=false` (set `false` in production so staff routes require Supabase Auth)

## 2. Supabase Database Setup

Apply the migrations in order via Supabase SQL Editor or `npx supabase db push`:
1. `supabase/migrations/20261207000000_billing.sql` (Platform billing ledger & invoices)
2. `supabase/migrations/20261207000100_core_multi_tenant.sql` (Plans, restaurants, roles, profiles, staff memberships)
3. `supabase/migrations/20261207000200_tables_and_menu.sql` (Tables, single-active `table_sessions`, `guest_sessions`, menu)
4. `supabase/migrations/20261207000300_orders_and_courses.sql` (Orders, course priority buckets, order items)
5. `supabase/migrations/20261207000400_service_billing_ops.sql` (Waiter assignments, hardware devices, service requests, bills, payments, notifications, audit logs)
6. `supabase/migrations/20261207000500_rls_and_realtime.sql` (Row Level Security policies, triggers, `supabase_realtime` enrollment)

Optional QA/Demo seed (clearly marked `is_demo = true`):
- Run `supabase/seed/0001_demo_restaurant.sql`

## 3. Physical Wireless Table Button Integration

Hardware gateways authenticate using per-device headers and send button events to `POST /api/v1/hardware/events`:
- Headers: `x-device-uid: <device_uid>`, `x-device-key: <raw_device_secret>` (SHA-256 hashed in `table_devices.api_key_hash`)
- Body: `{ "idempotencyKey": "unique-event-id", "buttonKey": "button_1", "quantity": 1 }`

## 4. Verification Commands

```powershell
npm install
npm run typecheck
npm test
npm run build
```
