import React, { useState } from 'react';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { formatCurrency, type Order } from '@hotelos/shared';

export function CustomerPortalPage() {
  const { orders, activeRestaurant, bills } = useDemoPreview();
  const [email, setEmail] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-md space-y-6 p-6">
        <Card>
          <CardHeader title="Customer Portal" subtitle="Sign in to view your order history and invoices" />
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-brand-ink">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <Button variant="primary" fullWidth onClick={() => setLoggedIn(true)}>
              Send Magic Link (Demo)
            </Button>
            <p className="text-[11px] text-brand-muted text-center">
              A magic link will be sent to your email. No password required.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-forest">
            Welcome Back
          </h1>
          <p className="text-xs text-brand-muted">
            Order history for {activeRestaurant.name}
          </p>
        </div>
        <Badge tone="emerald">Demo Session</Badge>
      </div>

      <Card>
        <CardHeader title="Recent Orders" subtitle="View your past dining experiences" />
        <div className="space-y-3">
          {orders.slice(0, 5).map((order: Order) => (
            <div key={order.id} className="rounded-xl border border-stone-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-brand-ink">{order.orderNumber}</p>
                  <p className="text-xs text-brand-muted">
                    Table {order.tableNumber} · {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-numeric font-bold text-brand-forest">
                    {formatCurrency(order.totalAmount, activeRestaurant.currency)}
                  </p>
                  <StatusBadge status={order.status} />
                </div>
              </div>
              <div className="mt-2 flex gap-2">
                <Button variant="outline" size="sm" disabled>
                  Download Invoice (PDF)
                </Button>
                <Button variant="outline" size="sm" disabled>
                  Book a Table
                </Button>
                <Button variant="outline" size="sm" disabled>
                  Leave Feedback
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}