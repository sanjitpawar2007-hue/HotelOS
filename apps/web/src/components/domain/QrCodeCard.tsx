import { QRCodeSVG } from 'qrcode.react';
import { Printer, RefreshCw } from 'lucide-react';
import type { RestaurantTable } from '@smartserve/shared';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export function QrCodeCard({
  table,
  restaurantName,
  restaurantSlug,
  onRotate,
}: {
  table: RestaurantTable;
  restaurantName: string;
  restaurantSlug: string;
  onRotate?: (tableId: string) => void;
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://smartserve.app';
  const scanUrl = `${origin}/scan/${table.qrToken}?restaurant=${encodeURIComponent(restaurantSlug)}`;

  return (
    <Card className="flex flex-col items-center text-center">
      <div className="mb-3 flex w-full items-center justify-between text-left">
        <div>
          <p className="font-display text-sm font-bold text-brand-ink">{table.label}</p>
          <p className="text-[11px] text-brand-muted">
            {table.zone} · {table.capacity} Seats · QR v{table.qrVersion}
          </p>
        </div>
        <span className="rounded-lg bg-brand-ivory px-2 py-1 font-numeric text-xs font-bold text-brand-forest">
          T-{table.tableNumber}
        </span>
      </div>

      <div className="rounded-2xl border border-brand-forest/10 bg-brand-ivory/50 p-4">
        <QRCodeSVG
          value={scanUrl}
          size={148}
          fgColor="#102A25"
          bgColor="#FFFFFF"
          level="M"
          includeMargin
        />
      </div>

      <p className="mt-2.5 text-[11px] font-semibold text-brand-forest">{restaurantName}</p>
      <p className="mt-0.5 max-w-[220px] truncate font-mono text-[10px] text-brand-muted">
        {table.qrToken}
      </p>

      <div className="mt-4 flex w-full gap-2">
        <Button
          variant="outline"
          size="sm"
          fullWidth
          onClick={() => window.print()}
        >
          <Printer className="h-3.5 w-3.5" />
          Print Tent
        </Button>
        {onRotate ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRotate(table.id)}
            title="Rotate QR Token"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rotate
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
