import { json } from '../_shared/cors.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { verifyWebhookSignature } from '../_shared/razorpay.ts';

/**
 * Razorpay webhook receiver for platform invoices.
 *
 * Security: every request must carry a valid X-Razorpay-Signature
 * (HMAC-SHA256 of the raw body with RAZORPAY_WEBHOOK_SECRET). Invalid
 * signatures are rejected with 400.
 *
 * Idempotency:
 *   * x-razorpay-event-id is recorded in razorpay_webhook_events (UNIQUE);
 *     duplicates return 200 without reprocessing.
 *   * invoice updates are guarded by status <> 'paid'.
 */

interface RazorpayEvent {
  event: string;
  payload?: {
    invoice?: { entity?: Record<string, any> };
    payment?: { entity?: Record<string, any> };
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!webhookSecret) {
    console.error('billing-webhook: RAZORPAY_WEBHOOK_SECRET is not configured');
    return json({ error: 'Webhook not configured' }, 500);
  }

  // Read the RAW body first — signature is over the exact bytes.
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature');

  const valid = await verifyWebhookSignature(rawBody, signature, webhookSecret);
  if (!valid) return json({ error: 'Invalid signature' }, 400);

  let event: RazorpayEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayEvent;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const eventId = req.headers.get('x-razorpay-event-id');
  const db = serviceClient();

  // Dedupe by Razorpay event id when present.
  let auditRowId: string | null = null;
  if (eventId) {
    const { data: inserted, error: insertError } = await db
      .from('razorpay_webhook_events')
      .upsert(
        { razorpay_event_id: eventId, event_type: event.event, payload: event },
        { onConflict: 'razorpay_event_id', ignoreDuplicates: true },
      )
      .select();

    if (insertError) {
      console.error('billing-webhook: audit insert failed', insertError.message);
    } else if (inserted && inserted.length > 0) {
      auditRowId = inserted[0].id;
    } else {
      // Row already exists: true duplicate if processed, retry if not.
      const { data: existing } = await db
        .from('razorpay_webhook_events')
        .select('id, processed_at')
        .eq('razorpay_event_id', eventId)
        .maybeSingle();

      if (existing?.processed_at) {
        return json({ ok: true, duplicate: true }, 200);
      }
      auditRowId = existing?.id ?? null;
    }
  }

  try {
    switch (event.event) {
      case 'invoice.paid':
        await handleInvoicePaid(db, event);
        break;
      case 'payment.failed':
        await handlePaymentFailed(db, event);
        break;
      case 'invoice.expired':
      case 'invoice.cancelled':
        await handleInvoiceExpired(db, event);
        break;
      default:
        // Acknowledge unhandled events so Razorpay stops retrying.
        break;
    }

    if (auditRowId) {
      await db
        .from('razorpay_webhook_events')
        .update({ processed_at: new Date().toISOString() })
        .eq('id', auditRowId);
    }

    return json({ ok: true }, 200);
  } catch (err) {
    // Return 500 so Razorpay retries; the event row stays unprocessed.
    console.error('billing-webhook processing error', err);
    return json({ error: 'Processing error' }, 500);
  }
});

async function handleInvoicePaid(
  db: ReturnType<typeof serviceClient>,
  event: RazorpayEvent,
): Promise<void> {
  const invoiceEntity = event.payload?.invoice?.entity ?? {};
  const razorpayInvoiceId: string | undefined = invoiceEntity.id;
  if (!razorpayInvoiceId) return;

  const paymentEntity = event.payload?.payment?.entity ?? {};
  const paymentId: string | null =
    invoiceEntity.payment_id ?? paymentEntity.id ?? null;
  const amountPaid = Number(invoiceEntity.amount_paid ?? invoiceEntity.amount ?? 0);

  const { data: updated, error } = await db
    .from('platform_invoices')
    .update({
      status: 'paid',
      paid_at: new Date().toISOString(),
      razorpay_payment_id: paymentId,
      last_error: null,
    })
    .eq('razorpay_invoice_id', razorpayInvoiceId)
    .neq('status', 'paid')
    .select();
  if (error) throw new Error(error.message);

  // Only write the ledger once (guarded by the update above).
  if (updated && updated.length > 0) {
    await db.from('platform_billing_ledger').insert({
      invoice_id: updated[0].id,
      hotel_id: updated[0].hotel_id,
      event: 'payment_captured',
      amount: amountPaid / 100,
      metadata: { razorpay_invoice_id: razorpayInvoiceId, razorpay_payment_id: paymentId },
    });
  }
}

async function handlePaymentFailed(
  db: ReturnType<typeof serviceClient>,
  event: RazorpayEvent,
): Promise<void> {
  const paymentEntity = event.payload?.payment?.entity ?? {};
  const razorpayInvoiceId: string | undefined =
    paymentEntity.invoice_id ?? event.payload?.invoice?.entity?.id;
  if (!razorpayInvoiceId) return;

  const reason =
    paymentEntity.error_description ??
    paymentEntity.error_reason ??
    'Payment failed';

  const { data: current } = await db
    .from('platform_invoices')
    .select('id, attempts, hotel_id')
    .eq('razorpay_invoice_id', razorpayInvoiceId)
    .maybeSingle();
  if (!current) return;

  await db
    .from('platform_invoices')
    .update({
      status: 'failed',
      attempts: (current.attempts ?? 0) + 1,
      last_error: String(reason),
    })
    .eq('id', current.id)
    .neq('status', 'paid');

  await db.from('platform_billing_ledger').insert({
    invoice_id: current.id,
    hotel_id: current.hotel_id,
    event: 'payment_failed',
    amount: 0,
    metadata: { razorpay_invoice_id: razorpayInvoiceId, reason: String(reason) },
  });
}

async function handleInvoiceExpired(
  db: ReturnType<typeof serviceClient>,
  event: RazorpayEvent,
): Promise<void> {
  const razorpayInvoiceId: string | undefined = event.payload?.invoice?.entity?.id;
  if (!razorpayInvoiceId) return;

  await db
    .from('platform_invoices')
    .update({ status: 'past_due', last_error: 'Invoice expired without payment' })
    .eq('razorpay_invoice_id', razorpayInvoiceId)
    .in('status', ['draft', 'issued', 'failed']);
}
