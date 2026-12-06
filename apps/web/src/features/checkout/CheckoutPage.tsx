import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';

export function CheckoutPage() {
  const { plans, addHotelPreview } = useDemoPreview();
  const navigate = useNavigate();
  const [selectedPlanId, setSelectedPlanId] = useState(plans[1]?.id ?? plans[0]?.id);
  const [hotelName, setHotelName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [whatsappSent, setWhatsappSent] = useState(false);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hotelName.trim() && selectedPlan) {
      addHotelPreview(hotelName.trim(), selectedPlan.id);
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 py-8">
        <Card surface="ivory" className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-emerald text-white">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-brand-forest">
            Subscription Activated!
          </h2>
          <p className="mt-2 text-sm text-brand-muted">
            <strong>{hotelName}</strong> has been subscribed to the{' '}
            <strong>{selectedPlan?.name}</strong> plan. A confirmation email has been sent to{' '}
            <strong>{contactEmail}</strong>.
          </p>
          <div className="mt-4 space-y-3 text-sm">
            <p className="font-medium text-brand-muted">Payment Breakdown</p>
            <div className="grid grid-cols-2 gap-2 text-left">
              <div>
                <span className="text-xs text-brand-muted">Monthly Recurring</span>
                <span className="font-bold text-brand-ink">${(selectedPlan?.monthlyPriceCents ?? 0) / 100}/month</span>
              </div>
              <div>
                <span className="text-xs text-brand-muted">Setup Fee (one-time)</span>
                <span className="font-bold text-brand-ink">$${(selectedPlan?.setupFeeCents ?? 0) / 100}</span>
              </div>
              <div>
                <span className="text-xs text-brand-muted">Platform Revenue Share (5%)</span>
                <span className="font-bold text-brand-ink">-${Math.round(((selectedPlan?.monthlyPriceCents ?? 0) * 0.05) * 100) / 100}/month</span>
              </div>
              <div>
                <span className="text-xs text-brand-muted">Hotel Net (after share)</span>
                <span className="font-bold text-brand-ink">-${Math.round(((selectedPlan?.monthlyPriceCents ?? 0) * 0.95) * 100) / 100}/month</span>
              </div>
            </div>
          </div>
          <p className="mt-1 text-xs text-brand-muted">
            Monthly charge: ${(selectedPlan?.monthlyPriceCents ?? 0) / 100}/month
            Setup Fee: $${(selectedPlan?.setupFeeCents ?? 0) / 100} (one-time)
          </p>
          {whatsappSent ? (
            <p className="mt-2 text-xs text-emerald-600 font-medium">✓ Invoice sent to WhatsApp</p>
          ) : (
            <div className="mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setWhatsappSent(true)}
              >
                Send Invoice to WhatsApp
              </Button>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="primary" onClick={() => navigate('/')}>
              Back to Portal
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
    <div className="mx-auto max-w-5xl space-y-6 py-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-brand-ink">
            Hotel Subscription Checkout
          </h1>
          <p className="text-sm text-brand-muted">
            Choose a plan and complete your subscription to get started with HotelOS.
          </p>
        </div>
        <Link to="/" className="text-sm font-semibold text-brand-forest hover:underline">
          ← Back to Portal
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Plan Selection */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Select a Plan" subtitle="Choose the plan that fits your property" className="mb-4" />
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
                    Up to {plan.maxTables} rooms · {plan.maxStaff} staff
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

          {/* Hotel Details */}
          <Card>
            <CardHeader title="Hotel Details" subtitle="Tell us about your property" className="mb-4" />
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-brand-ink">Hotel / Property Name</label>
                  <input
                    required
                    value={hotelName}
                    onChange={(e) => setHotelName(e.target.value)}
                    placeholder="e.g. Grand Palace Hotel"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brand-ink">Contact Email</label>
                  <input
                    required
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="admin@yourhotel.com"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="border-t border-stone-100 pt-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-brand-muted">
                  Payment Details (Demo)
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-brand-ink">Card Number</label>
                    <input
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="4242 4242 4242 4242"
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-brand-ink">Expiry</label>
                    <input
                      required
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
                <div className="mt-3 w-1/3">
                  <label className="block text-xs font-semibold text-brand-ink">CVC</label>
                  <input
                    required
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value)}
                    placeholder="123"
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 pt-4">
                <p className="text-xs text-brand-muted">
                  By subscribing, you agree to the HotelOS Terms of Service. Cancel anytime.
                </p>
                <Button type="submit" variant="primary" size="lg">
                  Subscribe — ${(selectedPlan?.monthlyPriceCents ?? 0) / 100}/mo + $${(selectedPlan?.setupFeeCents ?? 0) / 100} setup fee
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Order Summary */}
        <div>
          <Card className="sticky top-6">
            <CardHeader title="Order Summary" subtitle="Your subscription" className="mb-4" />
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-brand-muted">Plan</span>
                <span className="font-bold text-brand-ink">{selectedPlan?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Rooms</span>
                <span className="font-bold text-brand-ink">Up to {selectedPlan?.maxTables}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Staff</span>
                <span className="font-bold text-brand-ink">Up to {selectedPlan?.maxStaff}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">One-Time Setup Fee</span>
                <span className="font-bold text-brand-ink">$${(selectedPlan?.setupFeeCents ?? 0) / 100}</span>
              </div>
              <div className="border-t border-stone-100 pt-3">
                <div className="flex justify-between font-bold">
                  <span className="text-brand-ink">Monthly Total (recurring)</span>
                  <span className="font-numeric text-brand-forest">
                    ${(selectedPlan?.monthlyPriceCents ?? 0) / 100}/mo
                  </span>
                </div>
                <div className="flex justify-between font-bold pt-1 border-t border-stone-100">
                  <span className="text-brand-ink">Total Due Now</span>
                  <span className="font-numeric text-brand-forest">
                    $${((selectedPlan?.monthlyPriceCents ?? 0) + (selectedPlan?.setupFeeCents ?? 0)) / 100}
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