import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '@hotelos/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useToast } from '../../components/ui/Toast';
import {
  fetchBillingPreview,
  fetchBillingProfile,
  fetchPlatformInvoices,
  getBillingAccount,
  isPlatformBillingConfigured,
  onboardHotelBilling,
  type BillingAccount,
  type BillingPreview,
  type BillingProfile,
  type PlatformInvoice,
  type PlatformInvoiceStatus,
} from '../../lib/platformBilling';

const STATUS_TONE: Record<PlatformInvoiceStatus, 'emerald' | 'amber' | 'rose' | 'neutral'> = {
  draft: 'neutral',
  issued: 'amber',
  paid: 'emerald',
  failed: 'rose',
  past_due: 'rose',
  void: 'neutral',
};

const STATUS_LABEL: Record<PlatformInvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Payment due',
  paid: 'Paid',
  failed: 'Payment failed',
  past_due: 'Past due',
  void: 'Void',
};

const UNPAID = new Set<PlatformInvoiceStatus>(['issued', 'failed', 'past_due']);

function inr(amount: number): string {
  return formatCurrency(amount, 'INR');
}

function monthLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card surface="ivory">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{label}</p>
      <p className="mt-1 font-numeric text-2xl font-extrabold text-brand-forest">{value}</p>
      <p className="mt-1 text-xs text-brand-muted">{hint}</p>
    </Card>
  );
}

interface BillingDraft {
  businessName: string;
  billingEmail: string;
  billingPhone: string;
  gstin: string;
}

function BillingDetailsForm({
  hotelId,
  hotelName,
  profile,
  defaultEmail,
  submitting,
  onSubmit,
  onCancel,
}: {
  hotelId: string;
  hotelName: string;
  profile: BillingProfile | null;
  defaultEmail: string;
  submitting: boolean;
  onSubmit: (draft: BillingDraft) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<BillingDraft>({
    businessName: profile?.business_name ?? hotelName,
    billingEmail: profile?.billing_email ?? defaultEmail,
    billingPhone: profile?.billing_phone ?? '',
    gstin: profile?.gstin ?? '',
  });

  const bind = (key: keyof BillingDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((current) => ({ ...current, [key]: e.target.value }));

  return (
    <Card>
      <CardHeader
        title={profile ? 'Update billing details' : 'Link this hotel for billing'}
        subtitle="This connects the property to its monthly 5% platform invoices."
        action={
          onCancel ? (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          ) : undefined
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(draft);
        }}
        className="mt-4 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Hotel ID</label>
            <input
              readOnly
              value={hotelId}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-xs text-brand-muted"
            />
            <p className="mt-1 text-[11px] text-brand-muted">
              Fixed to this property so revenue can never be booked to another hotel.
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">
              Business / legal name
            </label>
            <input
              required
              value={draft.businessName}
              onChange={bind('businessName')}
              placeholder={hotelName}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Billing email</label>
            <input
              required
              type="email"
              value={draft.billingEmail}
              onChange={bind('billingEmail')}
              placeholder="accounts@yourhotel.com"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">Billing phone</label>
            <input
              value={draft.billingPhone}
              onChange={bind('billingPhone')}
              placeholder="+91 98765 43210"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-brand-ink">GSTIN</label>
            <input
              value={draft.gstin}
              onChange={bind('gstin')}
              placeholder="27ABCDE1234F1Z5"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm uppercase"
            />
            <p className="mt-1 text-[11px] text-brand-muted">
              Printed on each tax invoice for input credit.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-stone-100 pt-4">
          <Button type="submit" variant="primary" loading={submitting}>
            {profile ? 'Save billing details' : 'Link hotel for billing'}
          </Button>
          <p className="text-[11px] text-brand-muted">
            Linking does not charge anything now. Charges start with the first monthly bill.
          </p>
        </div>
      </form>
    </Card>
  );
}

function PreviewRow({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-brand-forest/10 bg-brand-ivory/50 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">{label}</p>
      <p className="mt-1 font-numeric text-lg font-extrabold text-brand-forest">{value}</p>
      <p className="mt-0.5 text-[11px] text-brand-muted">{note}</p>
    </div>
  );
}

function InvoiceRow({ invoice }: { invoice: PlatformInvoice }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-display text-sm font-bold text-brand-ink">
              {monthLabel(invoice.period_start)}
            </p>
            <Badge tone={STATUS_TONE[invoice.status]}>{STATUS_LABEL[invoice.status]}</Badge>
          </div>
          <p className="mt-1 text-[11px] text-brand-muted">
            Revenue {inr(Number(invoice.revenue_amount))} · Fee{' '}
            {inr(Number(invoice.fee_amount))} · GST {inr(Number(invoice.gst_amount))}
          </p>
        </div>
        <div className="text-right">
          <p className="font-numeric text-base font-extrabold text-brand-forest">
            {inr(Number(invoice.total_amount))}
          </p>
          {invoice.short_url && UNPAID.has(invoice.status) ? (
            <a
              href={invoice.short_url}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-emerald hover:underline"
            >
              Pay now
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>
      </div>
      {invoice.last_error ? (
        <p className="mt-2 text-[11px] text-rose-700">{invoice.last_error}</p>
      ) : null}
    </div>
  );
}

export function ManagerBillingPage() {
  const { activeRestaurant } = useDemoPreview();
  const { pushToast } = useToast();

  const hotelId = activeRestaurant.id;

  const [account, setAccount] = useState<BillingAccount | null>(null);
  const [profile, setProfile] = useState<BillingProfile | null>(null);
  const [invoices, setInvoices] = useState<PlatformInvoice[]>([]);
  const [preview, setPreview] = useState<BillingPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!isPlatformBillingConfigured) {
      setLoading(false);
      return;
    }

    setError(null);
    try {
      const nextAccount = await getBillingAccount();
      setAccount(nextAccount);

      if (!nextAccount) {
        setProfile(null);
        setInvoices([]);
        setPreview(null);
        return;
      }

      const nextProfile = await fetchBillingProfile(hotelId);
      setProfile(nextProfile);

      if (!nextProfile) {
        setInvoices([]);
        setPreview(null);
        return;
      }

      setInvoices(await fetchPlatformInvoices(hotelId));
      try {
        setPreview(await fetchBillingPreview(hotelId));
        setPreviewError(null);
      } catch (err) {
        setPreview(null);
        setPreviewError(err instanceof Error ? err.message : 'Could not preview the bill');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load platform billing');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handlePreview = async () => {
    setPreviewLoading(true);
    try {
      setPreview(await fetchBillingPreview(hotelId));
      setPreviewError(null);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Could not preview the bill');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleOnboard = async (draft: BillingDraft) => {
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const result = await onboardHotelBilling({ hotelId, ...draft });

      setProfile(result.profile);
      setFormOpen(false);
      await load();

      pushToast({
        tone: result.warning ? 'warning' : 'info',
        title: result.warning ? 'Hotel linked — gateway needs attention' : 'Platform billing linked',
        description:
          result.warning ??
          `Monthly bills for ${activeRestaurant.name} will be raised to this account.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not link billing';
      setError(message);
      pushToast({ tone: 'error', title: 'Billing link failed', description: message });
    } finally {
      setSubmitting(false);
    }
  };

  const outstanding = invoices
    .filter((invoice) => UNPAID.has(invoice.status))
    .reduce((sum, invoice) => sum + Number(invoice.total_amount), 0);
  const paidTotal = invoices
    .filter((invoice) => invoice.status === 'paid')
    .reduce((sum, invoice) => sum + Number(invoice.total_amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-ink">Platform Billing</h2>
          <p className="max-w-2xl text-xs text-brand-muted">
            HotelOS bills 5% of this hotel&apos;s verified monthly revenue, plus 18% GST on that
            fee. Guests keep paying the hotel directly — HotelOS never holds guest funds.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} loading={refreshing}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Platform fee" value="5%" hint="of verified monthly revenue" />
        <Stat label="GST on fee" value="18%" hint="added to each monthly invoice" />
        <Stat label="Hotel keeps" value="95%" hint="of guest revenue, settled directly" />
      </div>

      {!isPlatformBillingConfigured ? (
        <Card>
          <CardHeader
            title="Platform billing is not connected yet"
            subtitle="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the web app to activate this screen."
          />
          <p className="mt-3 text-xs text-brand-muted">
            Once Supabase is configured and the billing functions are deployed, hotel owners can
            link their property here and see every monthly bill.
          </p>
        </Card>
      ) : loading ? (
        <Card>
          <p className="text-xs text-brand-muted">Loading billing details…</p>
        </Card>
      ) : !account ? (
        <Card>
          <CardHeader
            title="Sign in to manage platform billing"
            subtitle="Bills are tied to the hotel owner's account."
          />
          <p className="mt-3 text-xs text-brand-muted">
            Sign in with the owner account (email or Google, once the Google provider is enabled in
            Supabase Auth). The account that links the hotel is the only one that can read its
            invoices and book revenue.
          </p>
          <div className="mt-4">
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-forest px-4 text-sm font-medium text-white transition hover:bg-brand-emerald"
            >
              Go to sign in
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {error ? (
            <Card className="border-rose-200 bg-rose-50/70">
              <p className="text-xs font-semibold text-rose-800">{error}</p>
            </Card>
          ) : null}

          {profile ? (
            <Card>
              <CardHeader
                title="Linked for platform billing"
                subtitle={`Hotel ID · ${profile.hotel_id}`}
                action={
                  <Badge tone={profile.status === 'active' ? 'emerald' : 'rose'}>
                    {profile.status === 'active' ? 'Active' : 'Suspended'}
                  </Badge>
                }
              />
              <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-brand-muted">Billing email</dt>
                  <dd className="mt-0.5 font-semibold text-brand-ink">{profile.billing_email}</dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Phone</dt>
                  <dd className="mt-0.5 font-semibold text-brand-ink">
                    {profile.billing_phone || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-brand-muted">GSTIN</dt>
                  <dd className="mt-0.5 font-semibold text-brand-ink">{profile.gstin || '—'}</dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Gateway customer</dt>
                  <dd className="mt-0.5 font-mono text-[11px] font-semibold text-brand-ink">
                    {profile.razorpay_customer_id || 'Pending — add Razorpay secrets'}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => setFormOpen(true)}>
                  <CreditCard className="h-3.5 w-3.5" />
                  Update billing details
                </Button>
                <p className="flex items-center gap-1.5 text-[11px] text-brand-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-emerald" />
                  Invoices are issued and verified server-side; the browser never computes the fee.
                </p>
              </div>
            </Card>
          ) : null}

          {!profile || formOpen ? (
            <BillingDetailsForm
              key={profile?.updated_at ?? 'new'}
              hotelId={hotelId}
              hotelName={activeRestaurant.name}
              profile={profile}
              defaultEmail={account.email ?? ''}
              submitting={submitting}
              onSubmit={handleOnboard}
              onCancel={profile ? () => setFormOpen(false) : undefined}
            />
          ) : null}

          {profile ? (
            <Card>
              <CardHeader
                title="Preview this month's bill"
                subtitle={
                  preview
                    ? `${monthLabel(preview.periodStart)} · month to date, provisional`
                    : 'Provisional, month to date'
                }
                action={
                  <Button variant="outline" size="sm" onClick={handlePreview} loading={previewLoading}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Recompute
                  </Button>
                }
              />

              {previewError ? (
                <p className="mt-4 text-xs font-semibold text-rose-800">{previewError}</p>
              ) : !preview ? (
                <p className="mt-4 text-xs text-brand-muted">Calculating from verified revenue…</p>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <PreviewRow
                      label="Verified revenue"
                      value={inr(preview.revenue)}
                      note={`${preview.entries} verified payment${preview.entries === 1 ? '' : 's'}`}
                    />
                    <PreviewRow
                      label={`Platform fee (${Math.round(preview.feeRate * 100)}%)`}
                      value={inr(preview.fee)}
                      note="5% of verified revenue"
                    />
                    <PreviewRow
                      label={`GST (${Math.round(preview.gstRate * 100)}%)`}
                      value={inr(preview.gst)}
                      note="18% of the platform fee"
                    />
                    <PreviewRow
                      label="Bill total"
                      value={inr(preview.total)}
                      note="fee + GST"
                    />
                  </div>

                  <p className="mt-3 text-[11px] text-brand-muted">
                    Period {preview.periodStart} → {preview.periodEnd} (exclusive). Computed
                    server-side from this hotel&apos;s verified revenue with the same formula the
                    monthly job uses. This preview creates no invoice and calls no payment gateway.
                  </p>

                  {preview.revenue === 0 ? (
                    <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900">
                      No verified revenue recorded this month yet. Use “Verify Cash” on a table bill
                      (Floor &amp; Tables) and recompute to see the 5% + GST math.
                    </p>
                  ) : null}
                </>
              )}
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="Monthly 5% invoices"
              subtitle="Raised automatically for the previous month once revenue is verified."
              action={
                <div className="text-right text-[11px] text-brand-muted">
                  <p>
                    Outstanding{' '}
                    <span className="font-numeric font-bold text-brand-ink">
                      {inr(outstanding)}
                    </span>
                  </p>
                  <p>
                    Paid to date{' '}
                    <span className="font-numeric font-bold text-brand-ink">{inr(paidTotal)}</span>
                  </p>
                </div>
              }
            />

            {invoices.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-stone-200 bg-brand-ivory/50 p-5 text-center">
                <p className="text-xs font-semibold text-brand-ink">No platform invoices yet</p>
                <p className="mx-auto mt-1 max-w-md text-xs text-brand-muted">
                  Verified guest payments are recorded against this hotel, and the monthly job turns
                  that revenue into a 5% + GST invoice.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {invoices.map((invoice) => (
                  <InvoiceRow key={invoice.id} invoice={invoice} />
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
