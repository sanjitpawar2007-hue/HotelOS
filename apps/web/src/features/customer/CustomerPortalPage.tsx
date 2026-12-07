import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency, type Order } from '@hotelos/shared';
import { isSupabaseConfigured, supabaseClient } from '../../lib/supabaseClient';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DemoDataBadge, StatusBadge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export function CustomerPortalPage() {
  const { orders, activeRestaurant } = useDemoPreview();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabaseClient) return;
    supabaseClient.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });
  }, []);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseClient) {
      pushToast({
        tone: 'warning',
        title: 'Supabase Auth required',
        description:
          'Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to send magic-link emails. Guests can dine without an account at /dine.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabaseClient.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/customer-portal` },
      });
      if (error) throw new Error(error.message);
      setSentTo(email.trim());
      pushToast({
        tone: 'info',
        title: 'Magic link email sent',
        description: `Check ${email.trim()} to complete sign-in.`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not send magic link',
        description: err instanceof Error ? err.message : 'Request failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-md space-y-6 p-6">
        <Card>
          <CardHeader
            title="Customer Account Portal"
            subtitle="Optional sign-in for receipt history (not required for table QR ordering)"
          />
          <form onSubmit={handleMagicLink} className="mt-4 space-y-4">
            {sentTo ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                Verification link sent to <strong>{sentTo}</strong>. Open the link in your inbox
                to view your history.
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-semibold text-brand-ink">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={submitting}
              disabled={!isSupabaseConfigured}
            >
              {isSupabaseConfigured
                ? 'Send Magic Link'
                : 'Magic Link Requires Supabase Config'}
            </Button>
            <div className="text-center">
              <Link to="/dine" className="text-xs font-semibold text-brand-forest hover:underline">
                Order directly at your table without signing in →
              </Link>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-forest">
            Signed in as {userEmail}
          </h1>
          <p className="text-xs text-brand-muted">
            Order history for {activeRestaurant.name}
          </p>
        </div>
        <DemoDataBadge />
      </div>

      <Card>
        <CardHeader title="Recent Orders" subtitle="Navigate to live menu or bill" />
        <div className="mt-3 space-y-3">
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
              <div className="mt-3 flex gap-2">
                <Link
                  to="/dine"
                  className="rounded-lg border border-brand-forest/20 px-3 py-1.5 text-xs font-semibold text-brand-forest hover:bg-brand-ivory"
                >
                  Open Menu
                </Link>
                <Link
                  to="/dine/bill"
                  className="rounded-lg border border-brand-forest/20 px-3 py-1.5 text-xs font-semibold text-brand-forest hover:bg-brand-ivory"
                >
                  View Bill & Receipt
                </Link>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
