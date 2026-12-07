import React, { useMemo, useState } from 'react';
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Flame,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  Sparkles,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  calculateTaxBreakdown,
  formatCurrency,
  SERVICE_REQUEST_LABELS,
  SERVICE_REQUEST_TYPES,
  type DietaryType,
  type MenuItem,
  type PaymentMethod,
  type ServiceRequestType,
} from '@hotelos/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { CustomerShell } from '../../components/layout/CustomerShell';
import { Badge, DemoDataBadge, DietaryBadge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Drawer, Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { CourseProgressTimeline } from '../../components/domain/CourseProgressTimeline';
import { ReceiptModal } from '../../components/domain/ReceiptModal';
import { useToast } from '../../components/ui/Toast';

export function QrScanResolverPage() {
  const { qrToken } = useParams<{ qrToken: string }>();
  const navigate = useNavigate();
  const { tables, setActiveTableId, activeRestaurant } = useDemoPreview();
  const { pushToast } = useToast();

  const matchedTable = tables.find((t) => t.qrToken === qrToken) ?? tables[4]!;
  const isMatched = tables.some((t) => t.qrToken === qrToken);

  const handleEnter = () => {
    setActiveTableId(matchedTable.id);
    pushToast({
      tone: 'demo',
      title: `Joined ${matchedTable.label} session`,
      description: 'QR session resolved in UI Preview (server token validation connects in Phase 3).',
    });
    navigate('/dine');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-ivory p-4">
      <Card className="w-full max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-forest text-brand-amber">
          <QrCode className="h-7 w-7" />
        </div>
        <div className="mt-3 flex justify-center">
          <DemoDataBadge />
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-brand-ink">
          {activeRestaurant.name}
        </h1>
        <p className="mt-1 text-sm text-brand-muted">
          {isMatched
            ? `Verified QR code for ${matchedTable.label} (${matchedTable.zone})`
            : `Preview fallback resolved to ${matchedTable.label}`}
        </p>

        <div className="mt-5 rounded-2xl border border-brand-forest/10 bg-brand-ivory/70 p-4 text-left text-xs text-brand-muted">
          <p className="font-semibold text-brand-ink">Table Privacy & Multi-Guest Session</p>
          <p className="mt-1">
            No account required. Multiple diners at {matchedTable.label} share one table tab while
            keeping other tables private.
          </p>
        </div>

        <Button variant="accent" size="lg" fullWidth className="mt-6" onClick={handleEnter}>
          Open Digital Menu for {matchedTable.label}
        </Button>
      </Card>
    </div>
  );
}

function MenuItemRow({
  item,
  currency,
  quantity,
  onAdd,
  onDelta,
}: {
  item: MenuItem;
  currency: string;
  quantity: number;
  onAdd: () => void;
  onDelta: (delta: number) => void;
}) {
  return (
    <Card padded={false} className="overflow-hidden transition hover:border-brand-forest/25">
      <div className="flex flex-col sm:flex-row">
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-stone-100 sm:w-40">
          <img
            src={item.imageUrl}
            alt={item.name}
            className={`h-full w-full object-cover transition duration-300 ${
              item.isAvailable ? 'hover:scale-105' : 'grayscale opacity-60'
            }`}
          />
          {!item.isAvailable ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-xs font-bold uppercase tracking-wider text-white">
              Unavailable
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DietaryBadge type={item.dietaryType} />
              <div className="flex items-center gap-1.5">
                <Badge tone={item.courseType === 'starters' ? 'amber' : 'neutral'}>
                  {item.courseType === 'starters'
                    ? 'Starter'
                    : item.courseType === 'main_course'
                      ? 'Main'
                      : 'Dessert'}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] text-brand-muted tabular-nums">
                  <Clock className="h-3 w-3" />
                  {item.prepTimeMinutes}m
                </span>
              </div>
            </div>

            <h3 className="mt-1.5 font-display text-base font-bold text-brand-ink">
              {item.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-brand-muted">
              {item.description}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 pt-1">
            <span className="font-numeric text-base font-extrabold text-brand-forest">
              {formatCurrency(item.price, currency)}
            </span>

            {!item.isAvailable ? (
              <Button size="sm" variant="outline" disabled>
                Sold Out
              </Button>
            ) : quantity === 0 ? (
              <Button size="sm" variant="primary" onClick={onAdd}>
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-brand-forest/20 bg-brand-ivory px-2 py-1">
                <button
                  type="button"
                  onClick={() => onDelta(-1)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg bg-white text-brand-forest shadow-sm hover:bg-stone-100"
                  aria-label={`Remove one ${item.name}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center font-numeric text-sm font-bold text-brand-forest">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onDelta(1)}
                  className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-forest text-white shadow-sm hover:bg-brand-emerald"
                  aria-label={`Add one more ${item.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function CustomerMenuPage() {
  const {
    activeRestaurant,
    tables,
    activeTableId,
    setActiveTableId,
    guestSessions,
    activeGuestSessionId,
    setActiveGuestSessionId,
    categories,
    menuItems,
    orders,
    cart,
    addToCart,
    updateCartQuantity,
  } = useDemoPreview();
  const navigate = useNavigate();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | DietaryType>('all');
  const [search, setSearch] = useState('');

  const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
  const featured = menuItems.filter((m) => m.isFeatured && m.isAvailable);
  const liveTableOrders = orders.filter(
    (order) =>
      order.tableId === table.id && !['completed', 'cancelled'].includes(order.status),
  );
  const visibleCategories = categories.filter((category) => category.isActive);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) return false;
      if (dietaryFilter !== 'all' && item.dietaryType !== dietaryFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dietaryFilter, menuItems, search, selectedCategoryId]);

  const getQty = (itemId: string) =>
    cart.find((c) => c.menuItem.id === itemId)?.quantity ?? 0;

  const renderItem = (item: MenuItem) => (
    <MenuItemRow
      key={item.id}
      item={item}
      currency={activeRestaurant.currency}
      quantity={getQty(item.id)}
      onAdd={() => addToCart(item)}
      onDelta={(delta) => updateCartQuantity(item.id, delta)}
    />
  );

  const showGrouped = selectedCategoryId === 'all' && !search.trim();
  const menuGroups = visibleCategories
    .map((category) => ({
      category,
      items: filteredItems.filter((item) => item.categoryId === category.id),
    }))
    .filter((group) => group.items.length > 0);
  const uncategorisedItems = filteredItems.filter(
    (item) => !visibleCategories.some((category) => category.id === item.categoryId),
  );

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-brand-forest text-white shadow-card">
        <img
          src={activeRestaurant.heroImageUrl ?? '/images/hero-dining.jpg'}
          alt={activeRestaurant.name}
          className="h-44 w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-forest via-brand-forest/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="amber">Table {table.tableNumber} · {table.zone}</Badge>
            <span className="text-[11px] text-stone-200">Course-Paced Kitchen</span>
          </div>
          <h1 className="mt-2 font-display text-xl font-extrabold text-white">
            Welcome to {activeRestaurant.name}
          </h1>
          <p className="mt-0.5 text-xs text-stone-200 line-clamp-2">
            {activeRestaurant.welcomeMessage}
          </p>
        </div>
      </div>

      {liveTableOrders.length > 0 ? (
        <button
          type="button"
          onClick={() => navigate('/dine/track')}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-brand-forest/15 bg-white px-4 py-3 text-left shadow-sm transition hover:border-brand-forest"
        >
          <div>
            <p className="text-xs font-bold text-brand-ink">
              {liveTableOrders.length} live order{liveTableOrders.length === 1 ? '' : 's'} at your
              table
            </p>
            <p className="text-[11px] text-brand-muted">Tap to track kitchen progress</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-brand-forest" />
        </button>
      ) : null}

      {/* Multi-Customer Same-Table Session Simulator */}
      <Card surface="ivory" className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Users className="h-4 w-4 text-brand-forest" />
            <span className="font-semibold text-brand-ink">Shared Table Session Preview:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Preview Table"
              value={activeTableId}
              onChange={(e) => setActiveTableId(e.target.value)}
              className="rounded-lg border border-brand-forest/20 bg-white px-2.5 py-1 text-xs font-semibold text-brand-forest"
            >
              {tables.slice(0, 8).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Preview Guest Device"
              value={activeGuestSessionId}
              onChange={(e) => setActiveGuestSessionId(e.target.value)}
              className="rounded-lg border border-brand-forest/20 bg-white px-2.5 py-1 text-xs font-semibold text-brand-forest"
            >
              {guestSessions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.displayName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Featured Horizontal Strip */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-brand-ink">
            Chef’s Featured & Popular
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-emerald">
            <Sparkles className="h-3.5 w-3.5 text-brand-amber" />
            Fresh Today
          </span>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {featured.map((item) => (
            <div
              key={item.id}
              className="w-56 shrink-0 overflow-hidden rounded-2xl border border-brand-forest/10 bg-white shadow-card"
            >
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-28 w-full object-cover"
              />
              <div className="p-3">
                <div className="flex items-center justify-between">
                  <DietaryBadge type={item.dietaryType} />
                  <span className="text-[10px] font-bold uppercase text-brand-amber">
                    {item.isPopular ? 'Popular' : 'Featured'}
                  </span>
                </div>
                <p className="mt-1 truncate font-display text-sm font-bold text-brand-ink">
                  {item.name}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-numeric text-sm font-bold text-brand-forest">
                    {formatCurrency(item.price, activeRestaurant.currency)}
                  </span>
                  <Button size="sm" variant="accent" onClick={() => addToCart(item)}>
                    Add
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Filters */}
      <section className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search paneer, dosa, starters, roti..."
            className="w-full rounded-2xl border border-brand-forest/15 bg-white py-2.5 pl-10 pr-4 text-sm text-brand-ink placeholder:text-brand-muted focus:border-brand-forest focus:outline-none focus:ring-2 focus:ring-brand-amber/50"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategoryId === 'all'
                ? 'bg-brand-forest text-white'
                : 'border border-brand-forest/15 bg-white text-brand-ink hover:bg-white/80'
            }`}
          >
            All Categories
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategoryId === cat.id
                  ? 'bg-brand-forest text-white'
                  : 'border border-brand-forest/15 bg-white text-brand-ink hover:bg-white/80'
              }`}
            >
              {cat.name}
              <span className="ml-1.5 opacity-70">
                {menuItems.filter((item) => item.categoryId === cat.id).length}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {(['all', 'veg', 'non_veg', 'vegan'] as const).map((diet) => (
            <button
              key={diet}
              type="button"
              onClick={() => setDietaryFilter(diet)}
              className={`rounded-xl px-3 py-1 text-xs font-medium capitalize transition ${
                dietaryFilter === diet
                  ? 'bg-brand-emerald text-white'
                  : 'bg-white/75 text-brand-muted hover:bg-white'
              }`}
            >
              {diet.replace('_', '-')}
            </button>
          ))}
        </div>
      </section>

      {/* Menu Sections */}
      <section className="space-y-3">
        {filteredItems.length === 0 ? (
          <EmptyState
            icon={<Utensils className="h-5 w-5" />}
            title="No dishes match your filter"
            description="Try clearing your search query or switching dietary categories."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setSelectedCategoryId('all');
                  setDietaryFilter('all');
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : showGrouped ? (
          <div className="space-y-7">
            {menuGroups.map((group) => (
              <div key={group.category.id} className="scroll-mt-24 space-y-3">
                <div className="flex items-baseline justify-between border-b border-brand-forest/10 pb-1.5">
                  <h2 className="font-display text-lg font-extrabold text-brand-forest">
                    {group.category.name}
                  </h2>
                  <span className="text-[11px] text-brand-muted">
                    {group.items.length} {group.items.length === 1 ? 'dish' : 'dishes'}
                  </span>
                </div>
                <div className="space-y-3">{group.items.map(renderItem)}</div>
              </div>
            ))}
            {uncategorisedItems.length > 0 ? (
              <div className="space-y-3">
                <h2 className="font-display text-lg font-extrabold text-brand-forest">More dishes</h2>
                <div className="space-y-3">{uncategorisedItems.map(renderItem)}</div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">{filteredItems.map(renderItem)}</div>
        )}
      </section>
    </div>
  );
}

function CustomerTrackPage() {
  const {
    orders,
    tables,
    activeTableId,
    activeGuestSessionId,
    releaseCourse,
    activeRestaurant,
  } = useDemoPreview();
  const [scope, setScope] = useState<'table' | 'mine'>('table');

  const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
  const tableOrders = orders.filter((o) => o.tableId === table.id);
  const visibleOrders =
    scope === 'mine'
      ? tableOrders.filter((o) => o.guestSessionId === activeGuestSessionId)
      : tableOrders;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-brand-ink">
            Live Order & Course Tracking
          </h1>
          <p className="text-xs text-brand-muted">
            Table {table.tableNumber} · Preparation times shown are estimates based on kitchen load.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-brand-forest/15 bg-white p-1">
          <button
            type="button"
            onClick={() => setScope('table')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              scope === 'table' ? 'bg-brand-forest text-white' : 'text-brand-muted'
            }`}
          >
            All Table Orders ({tableOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              scope === 'mine' ? 'bg-brand-forest text-white' : 'text-brand-muted'
            }`}
          >
            My Orders
          </button>
        </div>
      </div>

      {visibleOrders.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-5 w-5" />}
          title="No active orders yet"
          description="Select dishes from the digital menu to begin course-paced kitchen preparation."
        />
      ) : (
        visibleOrders.map((order) => (
          <Card key={order.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-extrabold text-brand-forest">
                    {order.orderNumber}
                  </span>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-0.5 text-xs text-brand-muted">
                  Ordered by <strong>{order.guestDisplayName}</strong> ·{' '}
                  {new Date(order.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div className="text-right">
                <p className="font-numeric text-sm font-bold text-brand-forest">
                  {formatCurrency(order.totalAmount, activeRestaurant.currency)}
                </p>
                <p className="text-[11px] text-brand-muted">
                  Est. ~{order.estimatedPrepMinutes}m total
                </p>
              </div>
            </div>

            {order.specialNotes ? (
              <div className="rounded-xl bg-brand-ivory px-3 py-2 text-xs text-brand-ink">
                <strong>Kitchen Note:</strong> {order.specialNotes}
              </div>
            ) : null}

            <CourseProgressTimeline
              order={order}
              mode="customer"
              onReleaseCourse={(orderId, courseType) =>
                releaseCourse(orderId, courseType, 'customer')
              }
            />
          </Card>
        ))
      )}
    </div>
  );
}

function CustomerBillPage() {
  const {
    activeRestaurant,
    tables,
    activeTableId,
    tableSessions,
    orders,
    bills,
    payments,
    recordDemoPaymentPreview,
  } = useDemoPreview();
  const { pushToast } = useToast();
  const [receiptOpen, setReceiptOpen] = useState(false);

  const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
  const session = tableSessions.find(
    (s) => s.tableId === table.id && (s.status === 'active' || s.status === 'billing'),
  );
  const tableOrders = orders.filter(
    (o) => o.tableId === table.id && o.status !== 'cancelled',
  );
  const subtotal = tableOrders.reduce((s, o) => s + o.subtotal, 0);
  const existingBill = session ? bills.find((b) => b.tableSessionId === session.id) ?? null : null;
  const breakdown = calculateTaxBreakdown(
    existingBill?.subtotal ?? subtotal,
    activeRestaurant.taxRatePercent,
    activeRestaurant.serviceChargePercent,
    existingBill?.discountAmount ?? 0,
  );
  const billPayments = existingBill
    ? payments.filter((p) => p.billId === existingBill.id)
    : [];

  const handlePayRequest = (method: PaymentMethod) => {
    if (!existingBill) {
      pushToast({
        tone: 'demo',
        title: 'Digital bill request previewed',
        description: 'Live session bill generation and payment verification connect in Phase 6.',
      });
      return;
    }
    if (method === 'online_gateway') {
      recordDemoPaymentPreview(existingBill.id, method);
      return;
    }
    pushToast({
      tone: 'demo',
      title: `${method.toUpperCase()} settlement intent noted`,
      description: 'Waiter or Manager verifies payment at table (never auto-marked paid on guest device).',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-extrabold text-brand-ink">
            Table {table.tableNumber} Consolidated Bill
          </h1>
          <p className="text-xs text-brand-muted">
            Combines orders from all guests seated at {table.label}.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
          <Receipt className="h-4 w-4" />
          Receipt
        </Button>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div>
            <p className="text-xs text-brand-muted">Bill Reference</p>
            <p className="font-display text-base font-bold text-brand-forest">
              {existingBill?.billNumber ?? 'OPEN SESSION ESTIMATE'}
            </p>
          </div>
          <StatusBadge status={existingBill?.status ?? 'open'} />
        </div>

        <div className="space-y-2 text-sm">
          {tableOrders.flatMap((o) =>
            o.courses.flatMap((c) =>
              c.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs">
                  <span>
                    <strong className="font-numeric">{item.quantity}×</strong>{' '}
                    {item.itemNameSnapshot}
                  </span>
                  <span className="font-numeric font-semibold">
                    {formatCurrency(item.unitPriceSnapshot * item.quantity, activeRestaurant.currency)}
                  </span>
                </div>
              )),
            ),
          )}
        </div>

        <div className="space-y-1.5 border-t border-stone-100 pt-3 text-xs">
          <div className="flex justify-between">
            <span className="text-brand-muted">Subtotal</span>
            <span className="font-numeric">{formatCurrency(breakdown.subtotal, activeRestaurant.currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-brand-muted">Tax ({activeRestaurant.taxRatePercent}% GST)</span>
            <span className="font-numeric">{formatCurrency(breakdown.taxAmount, activeRestaurant.currency)}</span>
          </div>
          {breakdown.discountAmount > 0 ? (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="font-numeric">
                -{formatCurrency(breakdown.discountAmount, activeRestaurant.currency)}
              </span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-brand-forest">
            <span>Total Payable</span>
            <span className="font-numeric">
              {formatCurrency(breakdown.finalAmount, activeRestaurant.currency)}
            </span>
          </div>
        </div>

        {billPayments.length > 0 ? (
          <div className="rounded-xl bg-brand-ivory p-3 text-xs">
            <p className="font-bold text-brand-ink">Payment Records</p>
            {billPayments.map((p) => (
              <div key={p.id} className="mt-1 flex items-center justify-between">
                <span className="uppercase">{p.method}</span>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button variant="outline" onClick={() => handlePayRequest('cash')}>
            <Wallet className="h-4 w-4" />
            Pay Cash
          </Button>
          <Button variant="secondary" onClick={() => handlePayRequest('upi')}>
            <CheckCircle2 className="h-4 w-4" />
            Pay via UPI
          </Button>
          <Button variant="accent" onClick={() => handlePayRequest('online_gateway')}>
            Online Gateway
          </Button>
        </div>
        <p className="text-center text-[11px] text-brand-muted">
          Payments require verified gateway webhook confirmation or authorized staff verification.
        </p>
      </Card>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        restaurant={activeRestaurant}
        tableNumber={table.tableNumber}
        bill={
          existingBill ?? {
            id: 'preview',
            restaurantId: activeRestaurant.id,
            tableSessionId: session?.id ?? 'preview',
            billNumber: 'DRAFT-PREVIEW',
            subtotal: breakdown.subtotal,
            taxAmount: breakdown.taxAmount,
            serviceChargeAmount: breakdown.serviceChargeAmount,
            discountAmount: breakdown.discountAmount,
            discountReason: null,
            finalAmount: breakdown.finalAmount,
            status: 'open',
            createdAt: new Date().toISOString(),
          }
        }
        orders={tableOrders}
      />
    </div>
  );
}

export function CustomerRoutes() {
  const {
    activeRestaurant,
    tables,
    activeTableId,
    cart,
    updateCartQuantity,
    updateCartInstructions,
    placeDemoOrder,
    createServiceRequest,
    serviceRequests,
    staff,
    waiterAssignments,
  } = useDemoPreview();
  const navigate = useNavigate();

  const [cartOpen, setCartOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [orderNotes, setOrderNotes] = useState('');
  const [rotiQty, setRotiQty] = useState(2);
  const [serviceNote, setServiceNote] = useState('');

  const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
  const tableAssignment = waiterAssignments.find(
    (a) => a.tableId === table.id && a.isPrimary && a.isActive,
  );
  const tableWaiter = staff.find((s) => s.id === tableAssignment?.waiterMemberId);
  const subtotal = cart.reduce((s, c) => s + c.menuItem.price * c.quantity, 0);
  const breakdown = calculateTaxBreakdown(
    subtotal,
    activeRestaurant.taxRatePercent,
    activeRestaurant.serviceChargePercent,
  );
  const activeTableRequests = serviceRequests.filter(
    (r) => r.tableId === table.id && r.status !== 'completed',
  );

  const handlePlaceOrder = () => {
    const order = placeDemoOrder(orderNotes);
    if (order) {
      setOrderNotes('');
      setCartOpen(false);
      navigate('/dine/track');
    }
  };

  const handleQuickService = (type: ServiceRequestType) => {
    createServiceRequest({
      tableId: table.id,
      requestType: type,
      quantity: type === 'extra_roti' ? rotiQty : undefined,
      notes: serviceNote || undefined,
      source: 'customer_app',
    });
    setServiceNote('');
    setServiceOpen(false);
  };

  return (
    <CustomerShell
      onOpenCart={() => setCartOpen(true)}
      onOpenServiceSheet={() => setServiceOpen(true)}
    >
      <Routes>
        <Route index element={<CustomerMenuPage />} />
        <Route path="track" element={<CustomerTrackPage />} />
        <Route path="bill" element={<CustomerBillPage />} />
      </Routes>

      {/* Order Cart Drawer */}
      <Drawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={`Order Cart · ${table.label}`}
        subtitle="Items automatically route to kitchen by course priority"
      >
        {cart.length === 0 ? (
          <EmptyState
            icon={<Utensils className="h-5 w-5" />}
            title="Your cart is empty"
            description="Add dishes from the digital menu to begin ordering."
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-brand-amber/40 bg-amber-50/70 p-3 text-xs text-amber-950">
              <div className="flex items-center gap-1.5 font-bold">
                <Flame className="h-3.5 w-3.5 text-amber-700" />
                Smart Course Pacing Active
              </div>
              <p className="mt-0.5">
                Starters begin first; Main Course & Desserts can be held until you’re ready.
              </p>
            </div>

            {cart.map((entry) => (
              <div
                key={entry.menuItem.id}
                className="rounded-xl border border-stone-200 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-brand-ink">
                      {entry.menuItem.name}
                    </p>
                    <p className="text-[11px] capitalize text-brand-muted">
                      {entry.menuItem.courseType.replace('_', ' ')} ·{' '}
                      {formatCurrency(entry.menuItem.price, activeRestaurant.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(entry.menuItem.id, -1)}
                      className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                    >
                      -
                    </button>
                    <span className="font-numeric text-sm font-bold">{entry.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(entry.menuItem.id, 1)}
                      className="rounded-lg bg-brand-forest px-2 py-0.5 text-xs font-bold text-white"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={entry.instructions}
                  onChange={(e) => updateCartInstructions(entry.menuItem.id, e.target.value)}
                  placeholder="Add spice level or allergy note..."
                  className="mt-2 w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs focus:border-brand-forest focus:outline-none"
                />
              </div>
            ))}

            <div>
              <label className="block text-xs font-semibold text-brand-ink">
                Overall Kitchen Notes
              </label>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Serve starters together, less oil..."
                className="mt-1 w-full rounded-xl border border-stone-200 p-2.5 text-xs focus:border-brand-forest focus:outline-none"
              />
            </div>

            <div className="space-y-1 rounded-xl bg-brand-ivory p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-brand-muted">Subtotal</span>
                <span className="font-numeric font-semibold">
                  {formatCurrency(breakdown.subtotal, activeRestaurant.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">
                  Taxes ({activeRestaurant.taxRatePercent}%)
                </span>
                <span className="font-numeric">
                  {formatCurrency(breakdown.taxAmount, activeRestaurant.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-brand-forest/10 pt-1.5 text-sm font-extrabold text-brand-forest">
                <span>Total (Est.)</span>
                <span className="font-numeric">
                  {formatCurrency(breakdown.finalAmount, activeRestaurant.currency)}
                </span>
              </div>
            </div>

            <Button variant="accent" size="lg" fullWidth onClick={handlePlaceOrder}>
              Confirm Order (UI Preview)
            </Button>
          </div>
        )}
      </Drawer>

      {/* Table Service Request Modal */}
      <Modal
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        title={`Table ${table.tableNumber} Service Assist`}
        subtitle="Instant smartphone alert to your assigned waiter"
      >
        <div className="space-y-4">
          <div
            className={`rounded-xl border p-3 text-xs ${
              tableWaiter
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-amber-300 bg-amber-50/70'
            }`}
          >
            <p className="font-bold text-brand-forest">
              {tableWaiter
                ? `Your table is served by ${tableWaiter.fullName}`
                : 'No waiter assigned to this table yet'}
            </p>
            <p className="mt-0.5 text-brand-muted">
              {tableWaiter
                ? 'Requests from this table go straight to their phone.'
                : 'The manager can see your request and will assign someone.'}
            </p>
          </div>

          {activeTableRequests.length > 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
              <p className="font-bold text-brand-forest">Active Table Requests</p>
              {activeTableRequests.map((req) => (
                <div key={req.id} className="mt-1.5 flex items-center justify-between">
                  <span>
                    {SERVICE_REQUEST_LABELS[req.requestType]}
                    {req.quantity ? ` × ${req.quantity}` : ''}
                  </span>
                  <StatusBadge status={req.status} />
                </div>
              ))}
            </div>
          ) : null}

          <div className="rounded-xl border border-stone-200 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-ink">Extra Roti Quantity</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRotiQty((q) => Math.max(1, q - 1))}
                  className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                >
                  -
                </button>
                <span className="font-numeric text-sm font-bold">{rotiQty}</span>
                <button
                  type="button"
                  onClick={() => setRotiQty((q) => Math.min(12, q + 1))}
                  className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <input
            type="text"
            value={serviceNote}
            onChange={(e) => setServiceNote(e.target.value)}
            placeholder="Optional note (e.g. warm water, extra plates)..."
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-brand-forest focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-2.5">
            {SERVICE_REQUEST_TYPES.map((type) => (
              <Button
                key={type}
                variant={type === 'call_waiter' ? 'accent' : 'outline'}
                onClick={() => handleQuickService(type)}
                className="justify-start"
              >
                {type === 'water' ? (
                  <Droplets className="h-4 w-4 text-sky-600" />
                ) : (
                  <BellRing className="h-4 w-4 text-brand-forest" />
                )}
                <span>
                  {SERVICE_REQUEST_LABELS[type]}
                  {type === 'extra_roti' ? ` (${rotiQty})` : ''}
                </span>
              </Button>
            ))}
          </div>
        </div>
      </Modal>
    </CustomerShell>
  );
}
