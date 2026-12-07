/**
 * Single source of truth for HotelOS platform fees (Model 1).
 *
 * Both the monthly invoicing job and the manager "preview this month's bill"
 * view call computePlatformFee, so the previewed numbers are exactly the
 * numbers that will be invoiced.
 */

export const FEE_RATE = 0.05;
export const GST_RATE = 0.18;

export interface FeeBreakdown {
  revenue: number;
  feeRate: number;
  fee: number;
  gstRate: number;
  gst: number;
  total: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** 5% of verified revenue, plus 18% GST on that fee. */
export function computePlatformFee(revenueInput: number): FeeBreakdown {
  const revenue = round2(Number(revenueInput) || 0);
  const fee = round2(revenue * FEE_RATE);
  const gst = round2(fee * GST_RATE);

  return {
    revenue,
    feeRate: FEE_RATE,
    fee,
    gstRate: GST_RATE,
    gst,
    total: round2(fee + gst),
  };
}
