import { useMemo } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { Building2, CreditCard, Globe, BarChart3, Download } from 'lucide-react';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import {
  DashboardSidebarShell,
  type SidebarNavItem,
} from '../../components/layout/DashboardSidebarShell';
import { Badge, DemoDataBadge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

function SuperAdminTenantsPage() {
  const { restaurants, plans, toggleRestaurantStatusPreview } = useDemoPreview();

  const activeCount = restaurants.filter((r) => r.status === 'active').length;
  const estMrrDollars = restaurants.reduce((sum, r) => {
    const plan = plans.find((p) => p.id === r.subscriptionPlanId);
    return sum + (plan ? plan.monthlyPriceCents / 100 : 0);
  }, 0);
    const estSetupFeesDollars = restaurants.reduce((sum, r) => {
    const plan = plans.find((p) => p.id === r.subscriptionPlanId);
    return sum + (plan?.setupFeeCents ?? 0) / 100;
  }, 0);
  const estRevenueShareDollars = restaurants.reduce((sum, r) => {
    const plan = plans.find((p) => p.id === r.subscriptionPlanId);
    return sum + (plan ? (plan.monthlyPriceCents / 100) * 0.05 : 0);
  }, 0);

  const trialExpiringHotels = restaurants.filter((r) => r.status !== 'active').length;
  const totalActiveHotels = restaurants.filter((r) => r.status === 'active').length;
  const notificationAlerts = [
    { id: 1, type: 'warning', title: 'Trial Expiring', message: `${trialExpiringHotels} hotel(s) need attention`, action: 'Review' },
    { id: 2, type: 'info', title: 'New Orders', message: `${totalActiveHotels} active hotel(s)`, action: 'View' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Registered Hotels
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            {restaurants.length}
          </p>
          <p className="mt-1 text-xs text-brand-muted">{activeCount} active hotels</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Estimated Demo MRR
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${estMrrDollars.toFixed(0)}/mo
          </p>
          <p className="mt-1 text-xs text-brand-muted">Across Starter, Growth & Enterprise</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Setup Fees Collected
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${estSetupFeesDollars.toFixed(0)}
          </p>
          <p className="mt-1 text-xs text-brand-muted">One-time onboarding revenue</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            5% Revenue Share
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${estRevenueShareDollars.toFixed(0)}/mo
          </p>
          <p className="mt-1 text-xs text-brand-muted">Estimated platform revenue share</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Tenant Isolation
          </p>
          <p className="mt-2 font-display text-lg font-extrabold text-brand-emerald">
            PostgreSQL RLS Enforced
          </p>
          <p className="mt-1 text-xs text-brand-muted">Strict hotel_id partitioning</p>
        </Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-brand-ink">
              Multi-Tenant Hotel Directory
            </h2>
            <p className="text-xs text-brand-muted">
              Manage active hotel accounts and subscription status
            </p>
          </div>
          <DemoDataBadge />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-brand-ivory/70 text-[11px] uppercase tracking-wider text-brand-muted">
              <tr>
                <th className="px-5 py-3">Hotel</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Setup Fee</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {restaurants.map((rest) => {
                const plan = plans.find((p) => p.id === rest.subscriptionPlanId);
                return (
                  <tr key={rest.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-brand-ink">{rest.name}</p>
                      <p className="text-brand-muted">
                        /{rest.slug} · {rest.address}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone="amber">{plan?.name ?? 'Growth'}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={rest.status} />
                    </td>
                    <td className="px-5 py-3.5 font-numeric text-brand-ink">
                      ${((plan?.setupFeeCents ?? 0) / 100).toFixed(0)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Button
                        size="sm"
                        variant={rest.status === 'active' ? 'outline' : 'secondary'}
                        onClick={() => toggleRestaurantStatusPreview(rest.id)}
                      >
                        {rest.status === 'active' ? 'Suspend (Preview)' : 'Activate (Preview)'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function SuperAdminPlansPage() {
  const { plans } = useDemoPreview();
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {plans.map((plan) => (
        <Card key={plan.id} className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-brand-forest">
                {plan.name}
              </h3>
              <Badge tone="emerald">{plan.code}</Badge>
            </div>
            <p className="mt-2 font-numeric text-3xl font-extrabold text-brand-ink">
              ${(plan.monthlyPriceCents / 100).toFixed(0)}
              <span className="text-xs font-normal text-brand-muted">/month</span>
            </p>
            <p className="mt-1 text-xs text-brand-muted">
              + ${((plan?.setupFeeCents ?? 0) / 100).toFixed(0)} one-time setup fee
            </p>
            <ul className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs text-brand-ink">
              {plan.features.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
          <div className="mt-5 flex gap-2">
            <Link to="/checkout" className="inline-flex w-full items-center justify-center rounded-xl bg-brand-forest px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-emerald">
              Preview Subscription Tier
            </Link>
          </div>
        </Card>
      ))}
    </div>
  );
}

function SuperAdminAnalyticsPage() {
  const { restaurants, plans } = useDemoPreview();
  const navigate = useNavigate();

  const exportCsv = () => {
    const header = 'Name,Slug,Status,Plan,MonthlyUSD\n';
    const rows = restaurants
      .map((r) => {
        const plan = plans.find((p) => p.id === r.subscriptionPlanId);
        return `"${r.name.replace(/"/g, '""')}","${r.slug}","${r.status}","${plan?.name ?? ''}",${((plan?.monthlyPriceCents ?? 0) / 100).toFixed(0)}`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'smartserve-tenants-preview.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalMonthlyRevenue = restaurants.reduce((sum, r) => {
    const plan = plans.find((p) => p.id === r.subscriptionPlanId);
    return sum + (plan ? plan.monthlyPriceCents / 100 : 0);
  }, 0);

  const totalSetupFees = restaurants.reduce((sum, r) => {
    const plan = plans.find((p) => p.id === r.subscriptionPlanId);
    return sum + (plan?.setupFeeCents ?? 0) / 100;
  }, 0);

  const revenueShare = totalMonthlyRevenue * 0.05;

  const trialExpiringHotels = restaurants.filter((r) => r.status !== 'active').length;
  const totalActiveHotels = restaurants.filter((r) => r.status === 'active').length;
  const notificationAlerts = [
    { id: 1, type: 'warning', title: 'Trial Expiring', message: `${trialExpiringHotels} hotel(s) need attention`, action: 'Review' },
    { id: 2, type: 'info', title: 'Active Hotels', message: `${totalActiveHotels} active hotel(s)`, action: 'View' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Total Monthly Revenue
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${totalMonthlyRevenue.toFixed(0)}/mo
          </p>
          <p className="mt-1 text-xs text-brand-muted">Across all hotel tenants</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            One-Time Setup Fees
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${totalSetupFees.toFixed(0)}
          </p>
          <p className="mt-1 text-xs text-brand-muted">Total onboarding revenue</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            5% Revenue Share
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            ${revenueShare.toFixed(0)}/mo
          </p>
          <p className="mt-1 text-xs text-brand-muted">Platform commission</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Active Hotels
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            {restaurants.filter((r) => r.status === 'active').length}
          </p>
          <p className="mt-1 text-xs text-brand-muted">
            of {restaurants.length} total tenants
          </p>
        </Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-stone-200 px-5 py-4">
          <h2 className="font-display text-base font-bold text-brand-ink">
            Revenue by Plan
          </h2>
          <p className="text-xs text-brand-muted">Monthly recurring revenue breakdown by subscription tier</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-brand-ivory/70 text-[11px] uppercase tracking-wider text-brand-muted">
              <tr>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Hotels</th>
                <th className="px-5 py-3">Monthly Price</th>
                <th className="px-5 py-3">Revenue</th>
                <th className="px-5 py-3">Share (5%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {plans.map((plan) => {
                const planHotels = restaurants.filter((r) => r.subscriptionPlanId === plan.id);
                const planRevenue = planHotels.length * (plan.monthlyPriceCents / 100);
                return (
                  <tr key={plan.id}>
                    <td className="px-5 py-3.5">
                      <Badge tone="amber">{plan.name}</Badge>
                    </td>
                    <td className="px-5 py-3.5">{planHotels.length}</td>
                    <td className="px-5 py-3.5">
                      ${(plan.monthlyPriceCents / 100).toFixed(0)}/mo
                    </td>
                    <td className="px-5 py-3.5 font-numeric">
                      ${planRevenue.toFixed(0)}/mo
                    </td>
                    <td className="px-5 py-3.5 font-numeric">
                      ${(planRevenue * 0.05).toFixed(0)}/mo
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Notification Alerts */}
      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-stone-200 px-5 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-brand-ink">
            Notification Alerts
          </h2>
        </div>
        <div className="p-4 space-y-2">
          {notificationAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-xl border px-4 py-3 ${
                alert.type === 'warning' ? 'border-amber-500/30 bg-amber-50' : 'border-emerald-500/30 bg-emerald-50'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className={`text-xl ${
                  alert.type === 'warning' ? 'text-amber-500' : 'text-emerald-500'
                } opacity-80`}
                  >{
                    alert.type === 'warning' ? '!' : 'ℹ'
                  }</span>
                <div>
                  <p className="font-medium text-brand-ink">{alert.title}</p>
                  <p className="text-[10px] text-stone-400">{alert.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/super-admin')}
                className="mt-2 text-xs font-medium text-brand-forest hover:underline"
              >
                {alert.action}
              </button>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5 mr-1" />
          Export Tenants CSV
        </Button>
      </div>
    </div>
  );
}

export function SuperAdminRoutes() {
  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/super-admin', label: 'Hotels', icon: <Building2 className="h-4 w-4" />, end: true },
      { to: '/super-admin/plans', label: 'Subscription Plans', icon: <CreditCard className="h-4 w-4" /> },
      { to: '/super-admin/analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    ],
    [],
  );

  return (
    <DashboardSidebarShell
      portalTitle="HotelOS Platform"
      portalSubtitle="Super Admin Control Plane"
      navItems={navItems}
      userLabel="Platform Operator"
      userRoleLabel="Super Admin"
      headerActions={
        <Badge tone="forest">
          <Globe className="h-3 w-3" />
          Multi-Tenant SaaS
        </Badge>
      }
    >
      <Routes>
        <Route index element={<SuperAdminTenantsPage />} />
        <Route path="plans" element={<SuperAdminPlansPage />} />
        <Route path="analytics" element={<SuperAdminAnalyticsPage />} />
      </Routes>
    </DashboardSidebarShell>
  );
}
