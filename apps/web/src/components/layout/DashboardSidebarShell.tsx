import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../ui/EmptyState';
import { DemoDataBadge } from '../ui/Badge';
import { DemoBanner } from './DemoBanner';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  end?: boolean;
}

export function DashboardSidebarShell({
  portalTitle,
  portalSubtitle,
  navItems,
  userLabel,
  userRoleLabel,
  headerActions,
  children,
}: {
  portalTitle: string;
  portalSubtitle: string;
  navItems: SidebarNavItem[];
  userLabel: string;
  userRoleLabel: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-brand-forest text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link to="/">
          <BrandLogo dark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-stone-300 hover:bg-white/10 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-brand-amber">
          {portalSubtitle}
        </p>
        <p className="mt-0.5 font-display text-sm font-bold text-white">{portalTitle}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-emerald text-white shadow-sm ring-1 ring-brand-amber/40'
                  : 'text-stone-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <span className="text-brand-amber">{item.icon}</span>
              {item.label}
            </span>
            {item.badge !== undefined ? (
              <span className="rounded-full bg-brand-amber px-2 py-0.5 text-[11px] font-bold text-brand-forest tabular-nums">
                {item.badge}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-xs font-semibold text-white">{userLabel}</p>
          <p className="text-[11px] text-stone-300">{userRoleLabel}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-brand-ivory text-brand-ink">
      <DemoBanner />
      <div className="flex min-h-[calc(100vh-33px)]">
        <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-64 shrink-0">{sidebarContent}</div>
            <div
              className="flex-1 bg-black/50"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-brand-forest/10 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-brand-forest/15 p-2 text-brand-forest hover:bg-brand-ivory lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-base font-bold text-brand-ink sm:text-lg">
                    {portalTitle}
                  </h1>
                  <DemoDataBadge />
                </div>
                <p className="text-xs text-brand-muted">{portalSubtitle}</p>
              </div>
            </div>
            {headerActions ? <div className="flex items-center gap-2">{headerActions}</div> : null}
          </header>

          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
