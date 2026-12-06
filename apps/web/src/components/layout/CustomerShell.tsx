import React from 'react';
import { NavLink } from 'react-router-dom';
import { BellRing, Clock, Receipt, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { formatCurrency } from '@smartserve/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { DemoBanner } from './DemoBanner';

export function CustomerShell({
  children,
  onOpenServiceSheet,
  onOpenCart,
}: {
  children: React.ReactNode;
  onOpenServiceSheet: () => void;
  onOpenCart: () => void;
}) {
  const { activeRestaurant, tables, activeTableId, cart, orders } = useDemoPreview();
  const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0);
  const activeOrdersCount = orders.filter(
    (o) => o.tableId === table.id && !['completed', 'cancelled'].includes(o.status),
  ).length;

  return (
    <div className="min-h-screen bg-brand-ivory pb-28 text-brand-ink">
      <DemoBanner />
      <header className="sticky top-0 z-30 border-b border-brand-forest/10 bg-brand-forest text-white shadow-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/icons/smartserve-mark.svg" alt="SmartServe" className="h-9 w-9 rounded-xl" />
            <div>
              <p className="font-display text-sm font-bold leading-tight text-white">
                {activeRestaurant.name}
              </p>
              <p className="text-[11px] text-stone-300">Powered by SmartServe</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenServiceSheet}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-amber px-3 py-1.5 text-xs font-bold text-brand-forest shadow-sm transition hover:brightness-105"
            >
              <BellRing className="h-3.5 w-3.5" />
              Table Service
            </button>
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold tabular-nums">
              Table {table.tableNumber}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>

      {cartCount > 0 ? (
        <div className="fixed bottom-16 left-0 right-0 z-30 px-4">
          <div className="mx-auto max-w-2xl">
            <button
              type="button"
              onClick={onOpenCart}
              className="flex w-full items-center justify-between rounded-2xl bg-brand-forest px-4 py-3 text-white shadow-elevated transition hover:bg-brand-emerald"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-amber text-sm font-extrabold text-brand-forest tabular-nums">
                  {cartCount}
                </span>
                <div className="text-left">
                  <p className="text-xs font-medium text-stone-300">Ready to send to kitchen</p>
                  <p className="font-display text-sm font-bold">View Order Cart</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-numeric text-base font-bold text-brand-amber">
                  {formatCurrency(cartSubtotal, activeRestaurant.currency)}
                </span>
                <ShoppingBag className="h-4 w-4" />
              </div>
            </button>
          </div>
        </div>
      ) : null}

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-brand-forest/10 bg-white/95 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          <NavLink
            to="/dine"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-brand-forest' : 'text-brand-muted'
              }`
            }
          >
            <UtensilsCrossed className="h-4 w-4" />
            Menu
          </NavLink>
          <NavLink
            to="/dine/track"
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-brand-forest' : 'text-brand-muted'
              }`
            }
          >
            <Clock className="h-4 w-4" />
            Track Order
            {activeOrdersCount > 0 ? (
              <span className="absolute right-6 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-amber px-1 text-[10px] font-bold text-brand-forest">
                {activeOrdersCount}
              </span>
            ) : null}
          </NavLink>
          <button
            type="button"
            onClick={onOpenServiceSheet}
            className="flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold text-brand-muted hover:text-brand-forest"
          >
            <BellRing className="h-4 w-4" />
            Call Waiter
          </button>
          <NavLink
            to="/dine/bill"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-brand-forest' : 'text-brand-muted'
              }`
            }
          >
            <Receipt className="h-4 w-4" />
            Bill & Pay
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
