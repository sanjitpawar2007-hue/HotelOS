import { corsHeaders, json } from '../_shared/cors.ts';
import { computePlatformFee } from '../_shared/fees.ts';
import { HttpError, serviceClient } from '../_shared/supabase.ts';
import { razorpayRequest, toPaise } from '../_shared/razorpay.ts';

/**
 * Monthly platform-fee job (Model 1).
 *
 * Auth: requires header `x-cron-secret` equal to BILLING_CRON_SECRET.
 * Called by pg_cron / an external scheduler, not by the browser.
 *
 * Body (all optional):
 *   { "all": true }                      -> every active hotel (default)
 *   { "hotelId": "rest-grand-palace" }   -> a single hotel
 *   { "periodStart": "YYYY-MM-01", "periodEnd": "YYYY-MM-01" }
 *   { "dryRun": true }                   -> compute only, no Razorpay calls
 *
 * Idempotency: the DB has UNIQUE(hotel_id, period_start) and we use a stable
 * Razorpay idempotency key, so re-running this job cannot double-bill.
 */

interface RunBody {
  all?: boolean;
  hotelId?: string;
  periodStart?: string;
  periodEnd?: string;
  dryRun?: boolean;
}

interface RazorpayInvoice {
  id: string;
  short_url?: string;
  status?: string;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function previousMonthUtc(now = new Date()): { start: string; end: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth(); // 0-based; current month
  return {
    start: isoDate(new Date(Date.UTC(y, m - 1, 1))),
    end: isoDate(new Date(Date.UTC(y, m, 1))),
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const cronSecret = Deno.env.get('BILLING_CRON_SECRET');
  if (!cronSecret) {
    return json({ error: 'BILLING_CRON_SECRET is not configured' }, 500);
  }
  if (req.headers.get('x-cron-secret') !== cronSecret) {
    return json({ error: 'Unauthorized' }, 401);
  }

  try {
    const body = (await req.json().catch(() => ({}))) as RunBody;
    const db = serviceClient();

    const defaults = previousMonthUtc();
    const periodStart = body.periodStart ?? defaults.start;
    const periodEnd = body.periodEnd ?? defaults.end;
    if (!DATE_RE.test(periodStart) || !DATE_RE.test(periodEnd)) {
      throw new HttpError(400, 'periodStart / periodEnd must be YYYY-MM-DD');
    }
    if (periodStart >= periodEnd) {
      throw new HttpError(400, 'periodStart must be before periodEnd');
    }

    // Resolve target hotels.
    let hotelIds: string[] = [];
    if (body.hotelId) {
      hotelIds = [body.hotelId];
    } else {
      const { data: profiles, error } = await db
        .from('hotel_billing_profiles')
        .select('hotel_id')
        .eq('status', 'active');
      if (error) throw new HttpError(500, error.message);
      hotelIds = (profiles ?? []).map((p: { hotel_id: string }) => p.hotel_id);
    }

    const results: Array<Record<string, unknown>> = [];

    for (const hotelId of hotelIds) {
      try {
        const result = await billHotel(db, hotelId, periodStart, periodEnd, Boolean(body.dryRun));
        results.push({ hotelId, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`billing-monthly: hotel ${hotelId} failed`, message);
        results.push({ hotelId, ok: false, error: message });
      }
    }

    return json({ periodStart, periodEnd, dryRun: Boolean(body.dryRun), results }, 200);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('billing-monthly error', err);
    return json({ error: 'Unexpected error' }, 500);
  }
});

async function billHotel(
  db: ReturnType<typeof serviceClient>,
  hotelId: string,
  periodStart: string,
  periodEnd: string,
  dryRun: boolean,
): Promise<Record<string, unknown>> {
  // 1. Revenue from the database (never trusted from the client).
  const { data: revenueData, error: revenueError } = await db.rpc('hotel_monthly_revenue', {
    p_hotel_id: hotelId,
    p_start: periodStart,
    p_end: periodEnd,
  });
  if (revenueError) throw new HttpError(500, revenueError.message);

  const { revenue, feeRate, fee, gstRate, gst, total } = computePlatformFee(
    Number(revenueData ?? 0),
  );
  if (revenue <= 0) {
    return { ok: true, skipped: 'no_revenue', revenue };
  }
  if (total <= 0) {
    return { ok: true, skipped: 'zero_total', revenue, fee, gst, total };
  }

  if (dryRun) {
    return { ok: true, dryRun: true, revenue, fee, gst, total };
  }

  // 2. Idempotent invoice row: one per (hotel_id, period_start).
  const { data: inserted, error: insertError } = await db
    .from('platform_invoices')
    .upsert(
      {
        hotel_id: hotelId,
        period_start: periodStart,
        period_end: periodEnd,
        revenue_amount: revenue,
        fee_rate: feeRate,
        fee_amount: fee,
        gst_rate: gstRate,
        gst_amount: gst,
        total_amount: total,
        status: 'draft',
      },
      { onConflict: 'hotel_id,period_start', ignoreDuplicates: true },
    )
    .select();

  if (insertError) throw new HttpError(500, insertError.message);

  let invoice = inserted?.[0];
  let isNew = Boolean(invoice);

  if (!invoice) {
    const { data: existing, error: fetchError } = await db
      .from('platform_invoices')
      .select('*')
      .eq('hotel_id', hotelId)
      .eq('period_start', periodStart)
      .single();
    if (fetchError) throw new HttpError(500, fetchError.message);
    invoice = existing;
    isNew = false;
  }

  if (!invoice) throw new HttpError(500, 'Could not load invoice row');

  if (isNew) {
    await db.from('platform_billing_ledger').insert({
      invoice_id: invoice.id,
      hotel_id: hotelId,
      event: 'invoice_created',
      amount: total,
      metadata: { revenue, fee, gst, period_start: periodStart, period_end: periodEnd },
    });
  }

  // Already issued/paid -> nothing to do (safe re-run).
  if (invoice.status === 'issued' || invoice.status === 'paid') {
    return {
      ok: true,
      skipped: 'already_billed',
      invoiceId: invoice.id,
      status: invoice.status,
      total,
    };
  }

  // 3. Need a Razorpay customer to invoice against.
  const { data: profile, error: profileError } = await db
    .from('hotel_billing_profiles')
    .select('razorpay_customer_id, billing_email')
    .eq('hotel_id', hotelId)
    .maybeSingle();
  if (profileError) throw new HttpError(500, profileError.message);

  if (!profile?.razorpay_customer_id) {
    await db
      .from('platform_invoices')
      .update({ last_error: 'Hotel has no Razorpay customer; run billing-onboard first' })
      .eq('id', invoice.id);
    return { ok: false, error: 'missing_razorpay_customer', invoiceId: invoice.id, total };
  }

  // 4. Create and issue the Razorpay invoice (stable idempotency key).
  const lineItems = [
    {
      name: 'Platform fee (5% of monthly revenue)',
      amount: toPaise(fee),
      currency: 'INR',
      quantity: 1,
    },
  ];
  if (gst > 0) {
    lineItems.push({
      name: 'GST @ 18% on platform fee',
      amount: toPaise(gst),
      currency: 'INR',
      quantity: 1,
    });
  }

  const created = await razorpayRequest<RazorpayInvoice>('/invoices', {
    method: 'POST',
    idempotencyKey: `invoice:${hotelId}:${periodStart}`,
    body: {
      customer_id: profile.razorpay_customer_id,
      type: 'invoice',
      currency: 'INR',
      description: `HotelOS platform fee — ${periodStart} to ${periodEnd}`,
      line_items: lineItems,
      notes: { hotel_id: hotelId, period_start: periodStart, period_end: periodEnd },
    },
  });

  const issued = await razorpayRequest<RazorpayInvoice>(`/invoices/${created.id}/issue`, {
    method: 'POST',
    idempotencyKey: `invoice-issue:${created.id}`,
    body: { sms_notify: 1, email_notify: 1 },
  });

  const { error: updateError } = await db
    .from('platform_invoices')
    .update({
      razorpay_invoice_id: created.id,
      short_url: issued.short_url ?? created.short_url ?? null,
      status: 'issued',
      issued_at: new Date().toISOString(),
      last_error: null,
      attempts: (invoice.attempts ?? 0) + 1,
    })
    .eq('id', invoice.id);
  if (updateError) throw new HttpError(500, updateError.message);

  await db.from('platform_billing_ledger').insert({
    invoice_id: invoice.id,
    hotel_id: hotelId,
    event: 'invoice_issued',
    amount: total,
    metadata: {
      razorpay_invoice_id: created.id,
      short_url: issued.short_url ?? null,
      revenue,
      fee,
      gst,
    },
  });

  return {
    ok: true,
    invoiceId: invoice.id,
    razorpayInvoiceId: created.id,
    shortUrl: issued.short_url ?? null,
    revenue,
    fee,
    gst,
    total,
    status: 'issued',
  };
}
