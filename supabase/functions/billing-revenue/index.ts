import { corsHeaders, json } from '../_shared/cors.ts';
import { HttpError, requireHotelOwner, requireUserId, serviceClient } from '../_shared/supabase.ts';

/**
 * Verified revenue feed (Model 1).
 *
 * The hotel keeps guest money; HotelOS only needs the revenue figure to bill
 * its 5% monthly fee. This function is the single write path into
 * hotel_revenue_entries so the monthly job always reads database truth.
 *
 * Rules:
 *   * caller must be signed in AND own the hotel's billing profile
 *   * only verified payments may be written (status is always 'verified')
 *   * external_ref is required and unique per hotel => retries are no-ops
 *   * only INR is accepted, because the monthly job sums one currency
 */

interface RevenueBody {
  hotelId?: string;
  amount?: number;
  currency?: string;
  source?: string;
  occurredAt?: string;
  externalRef?: string;
  metadata?: Record<string, unknown>;
}

const SOURCES = new Set(['pos', 'booking', 'manual']);
const MAX_AMOUNT = 1_000_000_000;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const userId = await requireUserId(req);
    const body = (await req.json().catch(() => null)) as RevenueBody | null;
    if (!body) throw new HttpError(400, 'Invalid JSON body');

    const hotelId = typeof body.hotelId === 'string' ? body.hotelId.trim() : '';
    if (!hotelId || hotelId.length > 120) throw new HttpError(400, 'hotelId is required');

    const amount = typeof body.amount === 'number' ? round2(body.amount) : Number.NaN;
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(400, 'amount must be a positive number');
    }
    if (amount > MAX_AMOUNT) throw new HttpError(400, 'amount exceeds the allowed limit');

    const currency = (body.currency ?? 'INR').toUpperCase();
    if (currency !== 'INR') throw new HttpError(400, 'Only INR revenue is supported');

    const source = body.source ?? 'pos';
    if (!SOURCES.has(source)) {
      throw new HttpError(400, 'source must be pos, booking or manual');
    }

    const externalRef =
      typeof body.externalRef === 'string' ? body.externalRef.trim() : '';
    if (!externalRef || externalRef.length > 200) {
      throw new HttpError(400, 'externalRef is required (max 200 characters)');
    }

    const occurredAt = new Date(body.occurredAt ?? new Date().toISOString());
    if (Number.isNaN(occurredAt.getTime())) {
      throw new HttpError(400, 'occurredAt must be an ISO timestamp');
    }
    if (occurredAt.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
      throw new HttpError(400, 'occurredAt cannot be in the future');
    }

    const metadata =
      body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? body.metadata
        : {};
    if (JSON.stringify(metadata).length > 4000) {
      throw new HttpError(400, 'metadata is too large');
    }

    const db = serviceClient();

    // Revenue can only be booked to a hotel this account owns.
    await requireHotelOwner(db, userId, hotelId);

    const { data: existing, error: existingError } = await db
      .from('hotel_revenue_entries')
      .select('id')
      .eq('hotel_id', hotelId)
      .eq('external_ref', externalRef)
      .maybeSingle();
    if (existingError) throw new HttpError(500, existingError.message);
    if (existing) return json({ ok: true, duplicate: true, entryId: existing.id }, 200);

    const { data: inserted, error: insertError } = await db
      .from('hotel_revenue_entries')
      .insert({
        hotel_id: hotelId,
        amount,
        currency,
        source,
        status: 'verified',
        occurred_at: occurredAt.toISOString(),
        external_ref: externalRef,
        metadata: { ...metadata, recorded_by: userId },
      })
      .select('id')
      .single();

    if (insertError) {
      // 23505 = unique_violation: a concurrent identical payment won the race.
      if ((insertError as { code?: string }).code === '23505') {
        return json({ ok: true, duplicate: true, entryId: null }, 200);
      }
      throw new HttpError(500, insertError.message);
    }

    return json({ ok: true, duplicate: false, entryId: inserted.id }, 201);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('billing-revenue error', err);
    return json({ error: 'Unexpected error' }, 500);
  }
});
