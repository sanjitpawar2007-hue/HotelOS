import { useMemo } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Building2, CreditCard, Globe } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
            Registered Restaurants
          </p>
          <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
            {restaurants.length}
          </p>
          <p className="mt-1 text-xs text-brand-muted">{activeCount} active tenants</p>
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
            Tenant Isolation
          </p>
          <p className="mt-2 font-display text-lg font-extrabold text-brand-emerald">
            PostgreSQL RLS Enforced
          </p>
          <p className="mt-1 text-xs text-brand-muted">Strict restaurant_id partitioning</p>
        </Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-brand-ink">
              Multi-Tenant Restaurant Directory
            </h2>
            <p className="text-xs text-brand-muted">
              Manage active restaurant accounts and subscription status
            </p>
          </div>
          <DemoDataBadge />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-brand-ivory/70 text-[11px] uppercase tracking-wider text-brand-muted">
              <tr>
                <th className="px-5 py-3">Restaurant</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Status</th>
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
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
            <p className="mt-2 text-xs text-brand-muted">
              Up to {plan.maxTables} tables · {plan.maxStaff} staff members
            </p>
            <ul className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs text-brand-ink">
              {plan.features.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
          <Button variant="outline" size="sm" className="mt-5" disabled>
            Plan Editor Connects Phase 3
          </Button>
        </Card>
      ))}
    </div>
  );
}

export function SuperAdminRoutes() {
  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/super-admin', label: 'Restaurants', icon: <Building2 className="h-4 w-4" />, end: true },
      { to: '/super-admin/plans', label: 'Subscription Plans', icon: <CreditCard className="h-4 w-4" /> },
    ],
    [],
  );

  return (
    <DashboardSidebarShell
      portalTitle="SmartServe Platform"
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
      </Routes>
    </DashboardSidebarShell>
  );
}
