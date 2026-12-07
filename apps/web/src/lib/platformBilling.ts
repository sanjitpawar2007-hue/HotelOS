import { isSupabaseConfigured, supabaseClient } from './supabaseClient';

/**
 * Client for the HotelOS platform-billing backend (Model 1).
 *
 * The hotel keeps guest revenue. HotelOS bills 5% of the hotel's verified
 * monthly revenue plus 18% GST on that fee. Revenue and fees are computed
 * server-side; this module only sends the signed-in user's JWT and reads
 * what Row Level Security allows that owner to see.
 */

export const PLATFORM_FEE_RATE = 0.05;
export const GST_RATE = 0.18;

export interface BillingProfile {
  id: string;
  hotel_id: string;
  owner_id: string | null;
  business_name: string | null;
  billing_email: string;
  billing_phone: string | null;
  gstin: string | null;
  razorpay_customer_id: string | null;
  mandate_status: 'none' | 'active' | 'failed';
  status: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
}

export type PlatformInvoiceStatus =
  | 'draft'
  | 'issued'
  | 'paid'
  | 'failed'
  | 'past_due'
  | 'void';

export interface PlatformInvoice {
  id: string;
  hotel_id: string;
  period_start: string;
  period_end: string;
  revenue_amount: number;
  fee_amount: number;
  gst_amount: number;
  total_amount: number;
  status: PlatformInvoiceStatus;
  short_url: string | null;
  last_error: string | null;
  issued_at: string | null;
  paid_at: string | null;
}

export interface BillingPreview {
  hotelId: string;
  /** First day of the current month (UTC). */
  periodStart: string;
  /** Exclusive end of the window (tomorrow, UTC), so today is included. */
  periodEnd: string;
  provisional: boolean;
  entries: number;
  revenue: number;
  feeRate: number;
  fee: number;
  gstRate: number;
  gst: number;
  total: number;
}

export interface BillingAccount {
  userId: string;
  email: string | null;
}

export interface OnboardBillingInput {
  hotelId: string;
  businessName: string;
  billingEmail: string;
  billingPhone?: string;
  gstin?: string;
}

export interface VerifiedRevenueInput {
  hotelId: string;
  amount: number;
  currency?: string;
  source?: 'pos' | 'booking' | 'manual';
  occurredAt?: string;
  /** Stable key (for example `bill:<id>`) so retries never double-count. */
  externalRef: string;
  metadata?: Record<string, unknown>;
}

export const isPlatformBillingConfigured = isSupabaseConfigured;

async function invokeBilling<T>(name: string, body: unknown): Promise<T> {
  if (!supabaseClient) throw new Error('Supabase is not configured.');

  const { data, error } = await supabaseClient.functions.invoke<T>(name, {
    body: body as Record<string, unknown>,
  });
  if (!error) return data as T;

  // FunctionsHttpError carries the response; surface the backend's message.
  let message = error.message;
  const response = (error as { context?: Response }).context;
  if (response) {
    try {
      const payload = (await response.clone().json()) as { error?: unknown };
      if (payload?.error) message = String(payload.error);
    } catch {
      // Non-JSON error body: keep the transport message.
    }
  }
  throw new Error(message);
}

export async function getBillingAccount(): Promise<BillingAccount | null> {
  if (!supabaseClient) return null;

  const { data, error } = await supabaseClient.auth.getSession();
  if (error) throw new Error(error.message);

  const user = data.session?.user;
  if (!user) return null;
  return { userId: user.id, email: user.email ?? null };
}

export async function onboardHotelBilling(
  input: OnboardBillingInput,
): Promise<{ profile: BillingProfile; warning: string | null }> {
  const result = await invokeBilling<{
    profile: BillingProfile;
    warning?: string | null;
  }>('billing-onboard', input);

  return { profile: result.profile, warning: result.warning ?? null };
}

export async function fetchBillingProfile(hotelId: string): Promise<BillingProfile | null> {
  if (!supabaseClient) throw new Error('Supabase is not configured.');

  const { data, error } = await supabaseClient
    .from('hotel_billing_profiles')
    .select('*')
    .eq('hotel_id', hotelId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as BillingProfile | null) ?? null;
}

export async function fetchPlatformInvoices(hotelId: string): Promise<PlatformInvoice[]> {
  if (!supabaseClient) throw new Error('Supabase is not configured.');

  const { data, error } = await supabaseClient
    .from('platform_invoices')
    .select('*')
    .eq('hotel_id', hotelId)
    .order('period_start', { ascending: false })
    .limit(60);

  if (error) throw new Error(error.message);
  return (data ?? []) as PlatformInvoice[];
}

export function fetchBillingPreview(hotelId: string): Promise<BillingPreview> {
  return invokeBilling<BillingPreview>('billing-preview', { hotelId });
}

export async function recordVerifiedRevenue(
  input: VerifiedRevenueInput,
): Promise<{ duplicate: boolean; entryId: string | null }> {
  const result = await invokeBilling<{
    duplicate?: boolean;
    entryId?: string | null;
  }>('billing-revenue', {
    ...input,
    currency: input.currency ?? 'INR',
    source: input.source ?? 'pos',
    occurredAt: input.occurredAt ?? new Date().toISOString(),
  });

  return { duplicate: Boolean(result.duplicate), entryId: result.entryId ?? null };
}
