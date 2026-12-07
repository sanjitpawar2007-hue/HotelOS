import { corsHeaders, json } from '../_shared/cors.ts';
import { HttpError, requireUserId, serviceClient } from '../_shared/supabase.ts';
import { razorpayRequest } from '../_shared/razorpay.ts';

interface OnboardBody {
  hotelId?: string;
  businessName?: string;
  billingEmail?: string;
  billingPhone?: string;
  gstin?: string;
  /** Optional auto-debit ceiling in rupees. Stored as paise. */
  mandateMaxAmount?: number;
}

interface RazorpayCustomer {
  id: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const userId = await requireUserId(req);
    const body = (await req.json().catch(() => null)) as OnboardBody | null;
    if (!body) throw new HttpError(400, 'Invalid JSON body');

    const hotelId = body.hotelId?.trim();
    const billingEmail = body.billingEmail?.trim();

    if (!hotelId) throw new HttpError(400, 'hotelId is required');
    if (!billingEmail) throw new HttpError(400, 'billingEmail is required');

    const db = serviceClient();

    const { data: existing, error: existingError } = await db
      .from('hotel_billing_profiles')
      .select('*')
      .eq('hotel_id', hotelId)
      .maybeSingle();

    if (existingError) throw new HttpError(500, existingError.message);

    // A hotel is claimed by one owner. Re-onboarding by the same owner is safe.
    if (existing?.owner_id && existing.owner_id !== userId) {
      throw new HttpError(403, 'This hotel is already linked to another account');
    }

    // Save the link first: revenue can be booked and the monthly job can see
    // the hotel even if the gateway is temporarily unavailable.
    const profile = {
      hotel_id: hotelId,
      owner_id: userId,
      business_name: body.businessName?.trim() || null,
      billing_email: billingEmail,
      billing_phone: body.billingPhone?.trim() || null,
      gstin: body.gstin?.trim() || null,
      razorpay_customer_id: existing?.razorpay_customer_id ?? null,
      mandate_max_amount:
        typeof body.mandateMaxAmount === 'number'
          ? Math.round(body.mandateMaxAmount * 100)
          : existing?.mandate_max_amount ?? null,
      status: 'active',
    };

    const { data: saved, error: upsertError } = await db
      .from('hotel_billing_profiles')
      .upsert(profile, { onConflict: 'hotel_id' })
      .select()
      .single();

    if (upsertError) throw new HttpError(500, upsertError.message);

    let customerId = saved.razorpay_customer_id as string | null;
    let warning: string | null = null;

    if (!customerId) {
      try {
        const customer = await razorpayRequest<RazorpayCustomer>('/customers', {
          method: 'POST',
          idempotencyKey: `onboard-customer:${hotelId}`,
          body: {
            name: body.businessName?.trim() || hotelId,
            email: billingEmail,
            contact: body.billingPhone?.trim() || undefined,
            notes: { hotel_id: hotelId },
          },
        });
        customerId = customer.id;

        const { error: customerError } = await db
          .from('hotel_billing_profiles')
          .update({ razorpay_customer_id: customerId })
          .eq('hotel_id', hotelId);
        if (customerError) throw new Error(customerError.message);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('billing-onboard: Razorpay customer failed', message);
        warning =
          'Billing is linked, but the Razorpay customer could not be created yet. ' +
          'Add the Razorpay secrets and run onboarding again before the first bill.';
      }
    }

    return json({ profile: { ...saved, razorpay_customer_id: customerId }, warning }, 200);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('billing-onboard error', err);
    return json({ error: 'Unexpected error' }, 500);
  }
});
