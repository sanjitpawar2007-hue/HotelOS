import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { Badge, DemoDataBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';

export function CheckoutPage() {
  const { plans, addHotelPreview } = useDemoPreview();
  const navigate = useNavigate();
  const [selectedPlanId, setSelectedPlanId] = useState(plans[1]?.id ?? plans[0]?.id);
  const [hotelName, setHotelName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];
  const monthlyDollars = (selectedPlan?.monthlyPriceCents ?? 0) / 100;
  const setupDollars = (selectedPlan?.setupFeeCents ?? 0) / 100;
  const platformShareDollars = Math.round(monthlyDollars * 0.05 * 100) / 100;
  const netDollars = Math.round(monthlyDollars * 0.95 * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hotelName.trim() && selectedPlan) {
      addHotelPreview(hotelName.trim(), selectedPlan.id);
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-8 px-4">
        <Card surface="ivory" className="text-center">
          <div className="mb-3 flex justify-center">
            <DemoDataBadge label="ONBOARDING PREVIEW · NO CHARGE MADE" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-brand-forest">
            Property Added to UI Preview Directory
          </h2>
          <p className="mt-2 text-sm text-brand-muted">
            <strong>{hotelName}</strong> was added locally under the{' '}
            <strong>{selectedPlan?.name}</strong> tier ({contactEmail}). No real payment was
            processed and no confirmation email was sent in Demo Preview mode.
          </p>
          <div className="mt-4 space-y-3 rounded-xl border border-brand-forest/10 bg-white p-4 text-sm">
            <p className="font-semibold text-brand-ink">Estimated Plan Summary</p>
            <div className="grid grid-cols-2 gap-3 text-left">
              <div>
                <span className="block text-xs text-brand-muted">Monthly Recurring</span>
                <span className="font-numeric font-bold text-brand-ink">
                  ${monthlyDollars.toFixed(0)}/month
                </span>
              </div>
              <div>
                <span className="block text-xs text-brand-muted">Setup Fee (one-time)</span>
                <span className="font-numeric font-bold text-brand-ink">
                  ${setupDollars.toFixed(0)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-brand-muted">5% Platform Fee Illustration</span>
                <span className="font-numeric font-bold text-brand-ink">
                  ${platformShareDollars.toFixed(2)}/month
                </span>
              </div>
              <div>
                <span className="block text-xs text-brand-muted">Net Example (95%)</span>
                <span className="font-numeric font-bold text-brand-ink">
                  ${netDollars.toFixed(2)}/month
                </span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-brand-muted">
            Live Razorpay invoicing & onboarding runs via the Manager → Platform Billing screen once
            Supabase & Razorpay credentials are configured.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" onClick={() => navigate('/manager/billing')}>
              Open Live Platform Billing
            </Button>
            <Button variant="outline" onClick={() => navigate('/super-admin')}>
              View in Super Admin
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold text-brand-ink">
              Property Subscription Preview
            </h1>
            <DemoDataBadge />
          </div>
          <p className="text-sm text-brand-muted">
            Preview subscription tiers. Live platform billing connects via Manager → Platform Billing.
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-brand-forest hover:underline">
          ← Back to Portal
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="Select a Plan"
              subtitle="Choose the plan that fits your property"
              className="mb-4"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    selectedPlanId === plan.id
                      ? 'border-brand-forest bg-brand-forest/5 ring-2 ring-brand-forest/30'
                      : 'border-stone-200 bg-white hover:border-brand-forest/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-extrabold text-brand-forest">
                      {plan.name}
                    </h3>
                    <Badge tone="emerald">{plan.code}</Badge>
                  </div>
                  <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-ink">
                    ${(plan.monthlyPriceCents / 100).toFixed(0)}
                    <span className="text-xs font-normal text-brand-muted">/month</span>
                  </p>
                  <p className="mt-1 text-xs text-brand-muted">
                    Up to {plan.maxTables} tables · {plan.maxStaff} staff
                  </p>
                  <ul className="mt-3 space-y-1 border-t border-stone-100 pt-2 text-xs text-brand-ink">
                    {plan.features.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Property Details"
              subtitle="Creates a preview tenant entry locally (no card charged)"
              className="mb-4"
            />
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brand-ink">
                    Property Name
                  </label>
                  <input
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Grand Palace Hotel"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brand-ink">
                    Contact Email
                  </label>
                  <input
                    required
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="admin@yourproperty.com"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-950">
                Card capture is intentionally omitted here until live Razorpay Checkout is linked via
                Manager → Platform Billing.
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                <p className="text-xs text-brand-muted">
                  Adds tenant to Super Admin UI Preview.
                </p>
                <Button type="submit" variant="primary" size="lg">
                  Preview Onboarding (${monthlyDollars.toFixed(0)}/mo + ${setupDollars.toFixed(0)}{' '}
                  setup)
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <div>
          <Card className="sticky top-6">
            <CardHeader title="Order Summary" subtitle="Estimated pricing" className="mb-4" />
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-brand-muted">Plan</span>
                <span className="font-bold text-brand-ink">{selectedPlan?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Tables</span>
                <span className="font-bold text-brand-ink">Up to {selectedPlan?.maxTables}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Staff</span>
                <span className="font-bold text-brand-ink">Up to {selectedPlan?.maxStaff}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">One-Time Setup Fee</span>
                <span className="font-bold text-brand-ink">${setupDollars.toFixed(0)}</span>
              </div>
              <div className="space-y-1 border-t border-stone-100 pt-3">
                <div className="flex justify-between font-bold">
                  <span className="text-brand-ink">Monthly Total (recurring)</span>
                  <span className="font-numeric text-brand-forest">
                    ${monthlyDollars.toFixed(0)}/mo
                  </span>
                </div>
                <div className="flex justify-between border-t border-stone-100 pt-1 font-bold">
                  <span className="text-brand-ink">Initial Total Estimate</span>
                  <span className="font-numeric text-brand-forest">
                    ${(monthlyDollars + setupDollars).toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-brand-ivory p-3 text-xs text-brand-muted">
              <p className="font-semibold text-brand-ink">Included Features:</p>
              <ul className="mt-1 space-y-0.5">
                {selectedPlan?.features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
