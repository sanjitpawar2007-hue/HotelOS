import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ChefHat,
  CreditCard,
  Globe,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { BrandLogo } from '../../components/ui/EmptyState';
import { Badge, DemoDataBadge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';

const PORTALS_EXTRA = [
  {
    to: '/checkout',
    title: 'Hotel Subscription Checkout',
    subtitle: 'Subscribe Your Hotel to a Plan',
    description:
      'Choose a subscription tier (Starter, Growth, or Enterprise), enter your hotel details, and complete checkout to activate your HotelOS account.',
    icon: CreditCard,
    accent: 'bg-brand-amber text-brand-forest',
    tag: 'Billing',
  },
];

const PORTALS = [
  {
    to: '/dine',
    title: 'Customer QR Dining',
    subtitle: 'Mobile-First Menu, Multi-Guest Cart & Course Tracker',
    description:
      'Scan Table 05 QR, switch between Guest 1 & Guest 2 on one shared table session, place course-aware orders, and trigger Water/Extra Roti requests.',
    icon: QrCode,
    accent: 'bg-brand-amber text-brand-forest',
    tag: 'Table 05 Active',
  },
  {
    to: '/manager',
    title: 'Hotel Manager',
    subtitle: 'Room Map, Live Bookings, Staff Zones & Analytics',
    description:
      'Monitor all tables, inspect course progression, assign waiter table zones, edit menu pricing/prep times, and test simulated hardware buttons.',
    icon: LayoutDashboard,
    accent: 'bg-brand-forest text-white',
    tag: 'Desktop Ops',
  },
  {
    to: '/kitchen',
    title: 'Chef Kitchen Display (KDS)',
    subtitle: 'High-Contrast Charcoal Display & Starter Priority',
    description:
      'Large-screen dark KDS displaying Starter priority tickets, held Main/Dessert courses, live elapsed timers, and audio alerts.',
    icon: ChefHat,
    accent: 'bg-brand-charcoal text-brand-amber',
    tag: 'Dark KDS',
  },
  {
    to: '/waiter',
    title: 'Waiter Service PWA',
    subtitle: 'Smartphone Request Queue & Assigned Tables',
    description:
      'Targeted service alerts (Water, Extra Roti, Papad, Call Waiter), duty toggle, ready-course pickup alerts, and browser notification fallback.',
    icon: Smartphone,
    accent: 'bg-brand-emerald text-white',
    tag: 'Mobile PWA',
  },
  {
    to: '/admin',
    title: 'Hotel Admin',
    subtitle: 'Property Settings, Staff Roles, Devices & Audit Trail',
    description:
      'Configure hotel taxes/branding, generate & rotate printable room QR codes, manage staff roles, and inspect hardware registry & audit logs.',
    icon: ShieldCheck,
    accent: 'bg-brand-forest text-brand-amber',
    tag: 'Tenant Admin',
  },
  {
    to: '/super-admin',
    title: 'Super Admin Platform',
    subtitle: 'Multi-Tenant Hotels & Subscription Tiers',
    description:
      'Oversee registered hotels, toggle tenant status, and configure Starter, Growth, and Enterprise subscription plans.',
    icon: Globe,
    accent: 'bg-stone-800 text-white',
    tag: 'SaaS Control',
  },
];

export function PortalHubPage() {
  const { activeRestaurant, tables, orders, serviceRequests } = useDemoPreview();
  const occupiedCount = tables.filter((t) => t.status === 'occupied').length;
  const openOrdersCount = orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length;
  const openRequestsCount = serviceRequests.filter((r) => r.status !== 'completed').length;

  return (
    <div className="min-h-screen bg-brand-ivory text-brand-ink">
      <header className="border-b border-brand-forest/10 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <BrandLogo />
          <div className="flex flex-wrap items-center gap-2">
            <DemoDataBadge label="PHASE 2 · UI PREVIEW" />
            <Badge tone={isSupabaseConfigured ? 'emerald' : 'amber'}>
              {isSupabaseConfigured ? 'Supabase Env Detected' : 'Supabase Setup Pending Phase 3'}
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-3xl bg-brand-forest text-white shadow-elevated">
          <img
            src="/images/hero-dining.jpg"
            alt="HotelOS luxury hotel interior"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="relative z-10 grid gap-6 p-6 sm:p-10 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-amber/20 px-3 py-1 text-xs font-bold text-brand-amber ring-1 ring-brand-amber/40">
                <Sparkles className="h-3.5 w-3.5" />
                Smart Hotel Management OS
              </span>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {activeRestaurant.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-200 sm:text-base">
                Unified room management, guest services, housekeeping orchestration, smartphone staff routing,
                and multi-tenant hotel analytics — choose any persona workspace below to
                explore the interactive Phase 2 Design System & UI.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-black/30 p-4 backdrop-blur-sm lg:grid-cols-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-300">Occupied Tables</span>
                <span className="font-numeric text-xl font-extrabold text-brand-amber">
                  {occupiedCount}/{tables.length}
                </span>
              </div>
              <div className="flex items-center justify-between border-white/10 lg:border-t lg:pt-2.5">
                <span className="text-xs text-stone-300">Active Orders</span>
                <span className="font-numeric text-xl font-extrabold text-white">
                  {openOrdersCount}
                </span>
              </div>
              <div className="flex items-center justify-between border-white/10 lg:border-t lg:pt-2.5">
                <span className="text-xs text-stone-300">Waiter Pings</span>
                <span className="font-numeric text-xl font-extrabold text-emerald-300">
                  {openRequestsCount}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-brand-ink">
                Role Workspaces & Interfaces
              </h2>
              <p className="text-xs text-brand-muted">
                All actions run against shared client preview state until Phase 3 connects Supabase & Express APIs.
              </p>
            </div>
            <Link
              to="/scan/vsc-qr-table-05-v1"
              className="hidden items-center gap-1.5 rounded-xl border border-brand-forest/20 bg-white px-3.5 py-2 text-xs font-bold text-brand-forest hover:bg-brand-ivory sm:inline-flex"
            >
              <QrCode className="h-4 w-4 text-brand-amber" />
              Simulate Table 05 QR Scan
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...PORTALS, ...PORTALS_EXTRA].map((portal) => {
              const Icon = portal.icon;
              return (
                <Link key={portal.to} to={portal.to} className="group block">
                  <Card className="flex h-full flex-col justify-between transition duration-200 group-hover:-translate-y-0.5 group-hover:border-brand-forest/30 group-hover:shadow-elevated">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${portal.accent}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <Badge tone="neutral">{portal.tag}</Badge>
                      </div>
                      <h3 className="mt-4 font-display text-lg font-bold text-brand-ink group-hover:text-brand-emerald">
                        {portal.title}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-brand-emerald">
                        {portal.subtitle}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-brand-muted">
                        {portal.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-3 text-xs font-bold text-brand-forest">
                      <span>Open Workspace</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mt-8">
          <Card surface="ivory" className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-forest text-brand-amber">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-brand-ink">
                  Demo Environment Notice
                </h3>
                <p className="mt-0.5 text-xs text-brand-muted">
                  Sample data shown represents <strong>{activeRestaurant.name}</strong> (INR ₹, 5% Hotel Tax). No payments are marked verified on real gateways during UI Preview.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="rounded-xl bg-brand-forest px-4 py-2 text-xs font-semibold text-white hover:bg-brand-emerald"
            >
              Staff Login Screen Preview
            </Link>
          </Card>
        </section>
      </main>
    </div>
  );
}
