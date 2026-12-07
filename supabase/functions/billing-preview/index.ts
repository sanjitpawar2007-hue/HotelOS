import { corsHeaders, json } from '../_shared/cors.ts';
import { computePlatformFee } from '../_shared/fees.ts';
import { HttpError, requireHotelOwner, requireUserId, serviceClient } from '../_shared/supabase.ts';

/**
 * Provisional bill preview for the manager billing screen.
 *
 * Computes the current month-to-date bill from hotel_revenue_entries using the
 * same hotel_monthly_revenue() function and computePlatformFee() math as the
 * monthly invoicing job, so the owner can confirm the 5% fee + 18% GST before
 * Razorpay and the cron are configured.
 *
 * This endpoint never writes anything and never calls Razorpay.
 */

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** First of the current UTC month through tomorrow (so today is included). */
function currentMonthWindow(now = new Date()): { start: string; endExclusive: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();

  return {
    start: isoDate(new Date(Date.UTC(y, m, 1))),
    endExclusive: isoDate(new Date(Date.UTC(y, m, d + 1))),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const userId = await requireUserId(req);
    const body = (await req.json().catch(() => ({}))) as { hotelId?: string };

    const hotelId = typeof body.hotelId === 'string' ? body.hotelId.trim() : '';
    if (!hotelId || hotelId.length > 120) throw new HttpError(400, 'hotelId is required');

    const db = serviceClient();
    await requireHotelOwner(db, userId, hotelId);

    const { start, endExclusive } = currentMonthWindow();

    const { data: revenueData, error: revenueError } = await db.rpc('hotel_monthly_revenue', {
      p_hotel_id: hotelId,
      p_start: start,
      p_end: endExclusive,
    });
    if (revenueError) throw new HttpError(500, revenueError.message);

    const { count, error: countError } = await db
      .from('hotel_revenue_entries')
      .select('id', { count: 'exact', head: true })
      .eq('hotel_id', hotelId)
      .eq('status', 'verified')
      .gte('occurred_at', start)
      .lt('occurred_at', endExclusive);
    if (countError) throw new HttpError(500, countError.message);

    return json(
      {
        hotelId,
        periodStart: start,
        periodEnd: endExclusive,
        provisional: true,
        entries: count ?? 0,
        ...computePlatformFee(Number(revenueData ?? 0)),
      },
      200,
    );
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error('billing-preview error', err);
    return json({ error: 'Unexpected error' }, 500);
  }
});
