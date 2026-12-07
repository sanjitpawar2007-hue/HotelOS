import { Printer } from 'lucide-react';
import { formatCurrency, type Bill, type Order, type Restaurant } from '@hotelos/shared';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DemoDataBadge, StatusBadge } from '../ui/Badge';

export function ReceiptModal({
  open,
  onClose,
  restaurant,
  tableNumber,
  bill,
  orders,
}: {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  tableNumber: string;
  bill: Bill | null;
  orders: Order[];
}) {
  const logoUrl = restaurant.logoUrl;
  const allItems = orders.flatMap((o) => o.courses.flatMap((c) => c.items));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={restaurant.receiptHeader || 'Printable Guest Receipt'}
      subtitle={`Table ${tableNumber} · ${bill?.billNumber ?? 'Open Session Preview'}`}
    >
      <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-5 font-sans text-sm">
        <div className="text-center">
          <div className="mb-1 flex justify-center">
            <DemoDataBadge label="DEMO RECEIPT" />
          </div>
          {logoUrl ? (
            <div className="mb-2 flex justify-center">
              <img src={logoUrl} alt="Hotel Logo" className="h-12 w-auto rounded" />
            </div>
          ) : null}
          <h3 className="font-display text-lg font-extrabold text-brand-forest">
            {restaurant.name}
          </h3>
          {restaurant.address ? (
            <p className="text-xs text-brand-muted">{restaurant.address}</p>
          ) : null}
          {restaurant.gstNumber ? (
            <p className="mt-0.5 font-mono text-[11px] text-brand-muted">
              GSTIN: {restaurant.gstNumber}
            </p>
          ) : null}
        </div>

        <div className="my-4 flex items-center justify-between border-y border-dashed border-stone-300 py-2 text-xs">
          <span>
            Table <strong>{tableNumber}</strong>
          </span>
          <span>Bill: {bill?.billNumber ?? 'DRAFT'}</span>
          {bill ? <StatusBadge status={bill.status} /> : null}
        </div>

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-stone-200 text-left text-brand-muted">
              <th className="py-1.5">Item</th>
              <th className="py-1.5 text-center">Qty</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {allItems.map((item) => (
              <tr key={item.id}>
                <td className="py-2 font-medium text-brand-ink">{item.itemNameSnapshot}</td>
                <td className="py-2 text-center tabular-nums">{item.quantity}</td>
                <td className="py-2 text-right font-numeric">
                  {formatCurrency(item.unitPriceSnapshot * item.quantity, restaurant.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {bill ? (
          <div className="mt-4 space-y-1.5 border-t border-dashed border-stone-300 pt-3 text-xs">
            <div className="flex justify-between">
              <span className="text-brand-muted">Subtotal</span>
              <span className="font-numeric">{formatCurrency(bill.subtotal, restaurant.currency)}</span>
            </div>
            {bill.discountAmount > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({bill.discountReason ?? 'Applied'})</span>
                <span className="font-numeric">
                  -{formatCurrency(bill.discountAmount, restaurant.currency)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-brand-muted">Taxes ({restaurant.taxRatePercent}%)</span>
              <span className="font-numeric">{formatCurrency(bill.taxAmount, restaurant.currency)}</span>
            </div>
            {bill.serviceChargeAmount > 0 ? (
              <div className="flex justify-between">
                <span className="text-brand-muted">Service Charge</span>
                <span className="font-numeric">
                  {formatCurrency(bill.serviceChargeAmount, restaurant.currency)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-bold text-brand-forest">
              <span>Grand Total</span>
              <span className="font-numeric">{formatCurrency(bill.finalAmount, restaurant.currency)}</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="no-print mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print Receipt
        </Button>
      </div>
    </Modal>
  );
}
