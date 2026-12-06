export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function calculateTaxBreakdown(
  subtotal: number,
  taxRatePercent: number,
  serviceChargePercent = 0,
  discountAmount = 0,
) {
  const safeDiscount = Math.min(roundMoney(Math.max(0, discountAmount)), roundMoney(subtotal));
  const taxableBase = roundMoney(subtotal - safeDiscount);
  const taxAmount = roundMoney((taxableBase * taxRatePercent) / 100);
  const serviceChargeAmount = roundMoney((taxableBase * serviceChargePercent) / 100);
  const finalAmount = roundMoney(taxableBase + taxAmount + serviceChargeAmount);
  return {
    subtotal: roundMoney(subtotal),
    discountAmount: safeDiscount,
    taxAmount,
    serviceChargeAmount,
    finalAmount,
  };
}
