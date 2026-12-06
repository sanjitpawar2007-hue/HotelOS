import React, { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  Clock,
  Cpu,
  LayoutDashboard,
  Plus,
  Receipt,
  Table2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import {
  calculateTaxBreakdown,
  COURSE_TYPES,
  DIETARY_TYPES,
  formatCurrency,
  formatElapsedTime,
  SERVICE_REQUEST_LABELS,
  SERVICE_REQUEST_TYPES,
  type CourseType,
  type DietaryType,
  type RestaurantTable,
  type ServiceRequestType,
} from '@smartserve/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import {
  DashboardSidebarShell,
  type SidebarNavItem,
} from '../../components/layout/DashboardSidebarShell';
import { Badge, DemoDataBadge, DietaryBadge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Drawer, Modal } from '../../components/ui/Modal';
import { CourseProgressTimeline } from '../../components/domain/CourseProgressTimeline';
import { ReceiptModal } from '../../components/domain/ReceiptModal';
import { AnalyticsCharts } from '../../components/charts/AnalyticsCharts';

function ManagerOverviewPage({
  onSelectTable,
}: {
  onSelectTable: (table: RestaurantTable) => void;
}) {
  const { activeRestaurant, tables, tableSessions, orders, serviceRequests, staff, waiterAssignments } =
    useDemoPreview();

  const occupiedTables = tables.filter((t) => t.status === 'occupied');
  const availableTables = tables.filter((t) => t.status === 'available');
  const tablesWithActiveOrders = new Set(
    orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).map((o) => o.tableId),
  );
  const occupiedNoOrderCount = occupiedTables.filter(
    (t) => !tablesWithActiveOrders.has(t.id),
  ).length;

  const newOrdersCount = orders.filter((o) => o.status === 'received').length;
  const preparingOrdersCount = orders.filter((o) =>
    ['accepted', 'preparing', 'partially_ready'].includes(o.status),
  ).length;
  const readyOrdersCount = orders.filter((o) => o.status === 'ready').length;
  const completedOrdersCount = orders.filter((o) =>
    ['served', 'completed'].includes(o.status),
  ).length;
  const todayRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + o.totalAmount, 0);

  const kpis = [
    {
      label: 'Tables Occupied',
      value: `${occupiedTables.length} / ${tables.length}`,
      sub: `${availableTables.length} available · ${occupiedNoOrderCount} seated w/o order`,
    },
    {
      label: 'Kitchen Pipeline',
      value: `${newOrdersCount + preparingOrdersCount}`,
      sub: `${newOrdersCount} new · ${preparingOrdersCount} preparing · ${readyOrdersCount} ready`,
    },
    {
      label: 'Today’s Session Value',
      value: formatCurrency(todayRevenue, activeRestaurant.currency),
      sub: `${completedOrdersCount} completed · ${orders.length} total tickets`,
    },
    {
      label: 'Active Service Alerts',
      value: `${serviceRequests.filter((r) => r.status !== 'completed').length}`,
      sub: `${staff.filter((s) => s.roleCode === 'waiter' && s.isOnline).length} waiters online`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-muted">
              {k.label}
            </p>
            <p className="mt-2 font-numeric text-2xl font-extrabold text-brand-forest">
              {k.value}
            </p>
            <p className="mt-1 text-xs text-brand-muted">{k.sub}</p>
          </Card>
        ))}
      </div>

      {/* Quick Floor Layout */}
      <Card>
        <CardHeader
          title="Live Floor Overview"
          subtitle="Click any table to inspect orders, course progression, waiter & billing"
          action={<DemoDataBadge label="INTERACTIVE FLOOR" />}
          className="mb-4"
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {tables.map((table) => {
            const session = tableSessions.find(
              (s) => s.tableId === table.id && s.status !== 'closed',
            );
            const tableOrders = orders.filter(
              (o) => o.tableId === table.id && o.status !== 'cancelled',
            );
            const tableTotal = tableOrders.reduce((s, o) => s + o.totalAmount, 0);
            const assignment = waiterAssignments.find(
              (a) => a.tableId === table.id && a.isPrimary,
            );
            const waiter = staff.find((s) => s.id === assignment?.waiterMemberId);

            return (
              <button
                key={table.id}
                type="button"
                onClick={() => onSelectTable(table)}
                className={`rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-card ${
                  table.status === 'occupied'
                    ? 'border-brand-forest/30 bg-emerald-50/40'
                    : table.status === 'reserved'
                      ? 'border-amber-300 bg-amber-50/50'
                      : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-brand-forest">
                    {table.label}
                  </span>
                  <StatusBadge status={table.status} />
                </div>
                <p className="mt-2 text-[11px] text-brand-muted">
                  {waiter ? waiter.fullName.split(' ')[0] : 'Unassigned'} · {table.capacity}p
                </p>
                <div className="mt-2 flex items-center justify-between text-xs font-semibold">
                  <span className="font-numeric text-brand-ink">
                    {tableTotal > 0 ? formatCurrency(tableTotal, activeRestaurant.currency) : '—'}
                  </span>
                  {session ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-brand-muted">
                      <Clock className="h-3 w-3" />
                      {formatElapsedTime(session.openedAt).slice(0, 5)}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Live Orders + Service Requests Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent Kitchen Orders" subtitle="Course-aware progress" className="mb-3" />
          <div className="space-y-2.5">
            {orders.slice(0, 5).map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between rounded-xl border border-stone-100 bg-brand-ivory/40 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-brand-ink">
                    {o.orderNumber} · Table {o.tableNumber}
                  </p>
                  <p className="text-brand-muted">
                    {o.courses.map((c) => `${c.courseType.replace('_', ' ')} (${c.status})`).join(' · ')}
                  </p>
                </div>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Service Request Feed" subtitle="Waiter smartphone queue" className="mb-3" />
          <div className="space-y-2.5">
            {serviceRequests.slice(0, 5).map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-stone-100 bg-brand-ivory/40 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-brand-ink">
                    Table {r.tableNumber} · {SERVICE_REQUEST_LABELS[r.requestType]}
                    {r.quantity ? ` × ${r.quantity}` : ''}
                  </p>
                  <p className="text-brand-muted">
                    Waiter: {r.assignedWaiterName ?? 'Unassigned'}
                    {r.isSimulated ? ' · [SIMULATED]' : ''}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ManagerTablesPage({
  onSelectTable,
}: {
  onSelectTable: (table: RestaurantTable) => void;
}) {
  const { tables, tableSessions, orders, staff, waiterAssignments, activeRestaurant } =
    useDemoPreview();
  const zones = Array.from(new Set(tables.map((t) => t.zone)));

  return (
    <div className="space-y-6">
      {zones.map((zone) => (
        <Card key={zone}>
          <CardHeader title={zone} subtitle="Interactive floor map" className="mb-4" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tables
              .filter((t) => t.zone === zone)
              .map((table) => {
                const session = tableSessions.find(
                  (s) => s.tableId === table.id && s.status !== 'closed',
                );
                const tableOrders = orders.filter(
                  (o) => o.tableId === table.id && o.status !== 'cancelled',
                );
                const amount = tableOrders.reduce((s, o) => s + o.totalAmount, 0);
                const assign = waiterAssignments.find(
                  (a) => a.tableId === table.id && a.isPrimary,
                );
                const waiter = staff.find((s) => s.id === assign?.waiterMemberId);

                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => onSelectTable(table)}
                    className="rounded-2xl border border-brand-forest/15 bg-brand-ivory/45 p-4 text-left transition hover:border-brand-forest hover:bg-white hover:shadow-card"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-extrabold text-brand-forest">
                        {table.label}
                      </span>
                      <StatusBadge status={table.status} />
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-brand-muted">
                      <p>Capacity: {table.capacity} guests</p>
                      <p>Waiter: {waiter?.fullName ?? 'Unassigned'}</p>
                      <p>
                        Active Orders:{' '}
                        <strong className="text-brand-ink">{tableOrders.length}</strong>
                      </p>
                      <p>
                        Amount:{' '}
                        <strong className="font-numeric text-brand-forest">
                          {formatCurrency(amount, activeRestaurant.currency)}
                        </strong>
                      </p>
                      {session ? (
                        <p className="text-[11px] text-amber-800">
                          Occupied {formatElapsedTime(session.openedAt).slice(0, 5)}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
          </div>
        </Card>
      ))}
    </div>
  );
}

function ManagerOrdersPage() {
  const { orders, activeRestaurant, releaseCourse } = useDemoPreview();
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = orders.filter((o) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'preparing') {
      return ['accepted', 'preparing', 'partially_ready'].includes(o.status);
    }
    if (statusFilter === 'completed') {
      return ['served', 'completed'].includes(o.status);
    }
    return o.status === statusFilter;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['all', 'received', 'preparing', 'ready', 'completed', 'cancelled'] as const).map(
          (f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                statusFilter === f
                  ? 'bg-brand-forest text-white'
                  : 'border border-brand-forest/15 bg-white text-brand-muted hover:text-brand-ink'
              }`}
            >
              {f === 'received' ? 'New' : f}
            </button>
          ),
        )}
      </div>

      <div className="space-y-4">
        {filtered.map((order) => (
          <Card key={order.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-extrabold text-brand-forest">
                    {order.orderNumber}
                  </span>
                  <Badge tone="forest">Table {order.tableNumber}</Badge>
                  <StatusBadge status={order.status} />
                </div>
                <p className="mt-0.5 text-xs text-brand-muted">
                  {order.guestDisplayName} · Est. {order.estimatedPrepMinutes}m
                </p>
              </div>
              <span className="font-numeric text-base font-extrabold text-brand-forest">
                {formatCurrency(order.totalAmount, activeRestaurant.currency)}
              </span>
            </div>
            <CourseProgressTimeline
              order={order}
              mode="manager"
              onReleaseCourse={(oid, ct) => releaseCourse(oid, ct, 'chef')}
            />
          </Card>
        ))}
      </div>
    </div>
  );
}

function ManagerStaffPage() {
  const { staff, tables, waiterAssignments, serviceRequests, assignWaiterToTable } =
    useDemoPreview();
  const waiters = staff.filter((s) => s.roleCode === 'waiter');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {staff.map((member) => {
          const pendingForWaiter = serviceRequests.filter(
            (r) => r.assignedWaiterId === member.id && r.status !== 'completed',
          ).length;

          return (
            <Card key={member.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-base font-bold text-brand-ink">
                    {member.fullName}
                  </p>
                  <p className="text-xs capitalize text-brand-muted">
                    {member.roleCode.replace('_', ' ')} · {member.staffCode}
                  </p>
                </div>
                <Badge tone={member.isOnline ? 'emerald' : 'neutral'}>
                  {member.isOnline ? 'Online' : 'Offline'}
                </Badge>
              </div>
              {member.roleCode === 'waiter' ? (
                <div className="mt-3 space-y-1 border-t border-stone-100 pt-2.5 text-xs text-brand-muted">
                  <p>
                    Assigned Tables:{' '}
                    <strong className="text-brand-ink">{member.assignedTableIds.length}</strong>
                  </p>
                  <p>
                    Pending Service Requests:{' '}
                    <strong className="text-amber-700">{pendingForWaiter}</strong>
                  </p>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title="Table-Wise Waiter Assignment"
          subtitle="Requests automatically route only to each table’s assigned waiter"
          className="mb-4"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => {
            const currentAssign = waiterAssignments.find(
              (a) => a.tableId === t.id && a.isPrimary,
            );
            return (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-stone-200 px-3.5 py-2.5"
              >
                <div>
                  <p className="font-display text-sm font-bold text-brand-ink">{t.label}</p>
                  <p className="text-[11px] text-brand-muted">{t.zone}</p>
                </div>
                <select
                  aria-label={`Assign waiter for ${t.label}`}
                  value={currentAssign?.waiterMemberId ?? ''}
                  onChange={(e) => assignWaiterToTable(t.id, e.target.value)}
                  className="rounded-lg border border-brand-forest/20 bg-brand-ivory px-2.5 py-1.5 text-xs font-semibold text-brand-forest"
                >
                  {waiters.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function ManagerMenuPage() {
  const {
    categories,
    menuItems,
    activeRestaurant,
    toggleMenuItemAvailability,
    addMenuItemPreview,
    updateMenuItemPrice,
  } = useDemoPreview();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('320');
  const [prepTime, setPrepTime] = useState('15');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [courseType, setCourseType] = useState<CourseType>('starters');
  const [dietaryType, setDietaryType] = useState<DietaryType>('veg');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    addMenuItemPreview({
      categoryId,
      name: name.trim(),
      description: description.trim(),
      price: Number(price) || 0,
      imageUrl: '/images/menu/paneer-tikka.jpg',
      dietaryType,
      courseType,
      prepTimeMinutes: Number(prepTime) || 12,
      isAvailable: true,
      isFeatured: false,
      isPopular: false,
      tags: ['New'],
    });
    setName('');
    setDescription('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-ink">
            Menu, Pricing & Course Configuration
          </h2>
          <p className="text-xs text-brand-muted">
            Configure availability, preparation time estimates, and course priority buckets.
          </p>
        </div>
        <Button variant="accent" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Menu Item
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {menuItems.map((item) => (
          <Card key={item.id} className="flex gap-3.5 p-4">
            <img
              src={item.imageUrl}
              alt={item.name}
              className="h-20 w-20 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="truncate font-display text-sm font-bold text-brand-ink">
                    {item.name}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <DietaryBadge type={item.dietaryType} />
                    <Badge tone="neutral">{item.courseType.replace('_', ' ')}</Badge>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMenuItemAvailability(item.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    item.isAvailable
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.isAvailable ? 'Available' : 'Sold Out'}
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs">
                <span className="font-numeric font-bold text-brand-forest">
                  {formatCurrency(item.price, activeRestaurant.currency)} · {item.prepTimeMinutes}m prep
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateMenuItemPrice(item.id, item.price + 10, item.prepTimeMinutes)
                  }
                  className="text-xs font-semibold text-brand-emerald hover:underline"
                >
                  +₹10 Preview
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Menu Dish (UI Preview)">
        <form onSubmit={handleAdd} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold">Dish Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              placeholder="e.g. Truffle Dal Makhani"
            />
          </div>
          <div>
            <label className="font-semibold">Description</label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold">Price (₹)</label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold">Prep Time (min)</label>
              <input
                type="number"
                min={1}
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="font-semibold">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold">Course</label>
              <select
                value={courseType}
                onChange={(e) => setCourseType(e.target.value as CourseType)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {COURSE_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold">Dietary</label>
              <select
                value={dietaryType}
                onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {DIETARY_TYPES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button type="submit" variant="accent" fullWidth>
            Add Dish to Preview Menu
          </Button>
        </form>
      </Modal>
    </div>
  );
}

function ManagerAnalyticsAndHardwarePage() {
  const { analytics, activeRestaurant, tables, createServiceRequest } = useDemoPreview();
  const [simTableId, setSimTableId] = useState(tables[4]?.id ?? tables[0]!.id);
  const [simType, setSimType] = useState<ServiceRequestType>('water');

  return (
    <div className="space-y-6">
      <Card className="border-brand-amber/40 bg-amber-50/60">
        <CardHeader
          title="Simulated Hardware Wireless Button Test Bench"
          subtitle="Explicitly labeled simulation for testing wireless table button routing to Waiter PWA"
          action={<DemoDataBadge label="SIMULATION ONLY" />}
          className="mb-3"
        />
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={simTableId}
            onChange={(e) => setSimTableId(e.target.value)}
            className="rounded-xl border border-brand-forest/20 bg-white px-3 py-2 text-xs font-semibold"
          >
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} ({t.zone})
              </option>
            ))}
          </select>
          <select
            value={simType}
            onChange={(e) => setSimType(e.target.value as ServiceRequestType)}
            className="rounded-xl border border-brand-forest/20 bg-white px-3 py-2 text-xs font-semibold"
          >
            {SERVICE_REQUEST_TYPES.map((t) => (
              <option key={t} value={t}>
                Button: {SERVICE_REQUEST_LABELS[t]}
              </option>
            ))}
          </select>
          <Button
            variant="accent"
            onClick={() =>
              createServiceRequest({
                tableId: simTableId,
                requestType: simType,
                quantity: simType === 'extra_roti' ? 2 : undefined,
                notes: 'Simulated hardware button press',
                source: 'hardware_simulation',
              })
            }
          >
            <Cpu className="h-4 w-4" />
            Trigger Simulated Button Press
          </Button>
        </div>
      </Card>

      <AnalyticsCharts analytics={analytics} currency={activeRestaurant.currency} />
    </div>
  );
}

export function ManagerRoutes() {
  const {
    activeRestaurant,
    tables,
    tableSessions,
    orders,
    bills,
    staff,
    waiterAssignments,
    serviceRequests,
    recordDemoPaymentPreview,
    applyDemoDiscountPreview,
    closeTableSessionPreview,
  } = useDemoPreview();

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;
  const selectedSession = selectedTable
    ? tableSessions.find((s) => s.tableId === selectedTable.id && s.status !== 'closed') ?? null
    : null;
  const selectedOrders = selectedTable
    ? orders.filter((o) => o.tableId === selectedTable.id && o.status !== 'cancelled')
    : [];
  const selectedBill = selectedSession
    ? bills.find((b) => b.tableSessionId === selectedSession.id) ?? null
    : null;
  const computedSubtotal = selectedOrders.reduce((s, o) => s + o.subtotal, 0);
  const breakdown = calculateTaxBreakdown(
    selectedBill?.subtotal ?? computedSubtotal,
    activeRestaurant.taxRatePercent,
    activeRestaurant.serviceChargePercent,
    selectedBill?.discountAmount ?? 0,
  );

  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { to: '/manager', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
      { to: '/manager/tables', label: 'Floor & Tables', icon: <Table2 className="h-4 w-4" /> },
      {
        to: '/manager/orders',
        label: 'Orders',
        icon: <ClipboardList className="h-4 w-4" />,
        badge: orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length,
      },
      {
        to: '/manager/staff',
        label: 'Staff & Zones',
        icon: <Users className="h-4 w-4" />,
        badge: serviceRequests.filter((r) => r.status !== 'completed').length,
      },
      { to: '/manager/menu', label: 'Menu & Courses', icon: <UtensilsCrossed className="h-4 w-4" /> },
      { to: '/manager/analytics', label: 'Analytics & Sim', icon: <BarChart3 className="h-4 w-4" /> },
    ],
    [orders, serviceRequests],
  );

  const assignedWaiter = selectedTable
    ? staff.find(
        (s) =>
          s.id ===
          waiterAssignments.find((a) => a.tableId === selectedTable.id && a.isPrimary)
            ?.waiterMemberId,
      )
    : null;

  return (
    <DashboardSidebarShell
      portalTitle={activeRestaurant.name}
      portalSubtitle="Manager Operations Dashboard"
      navItems={navItems}
      userLabel="Meera Nair"
      userRoleLabel="Floor Manager · MGR-01"
    >
      <Routes>
        <Route index element={<ManagerOverviewPage onSelectTable={(t) => setSelectedTableId(t.id)} />} />
        <Route path="tables" element={<ManagerTablesPage onSelectTable={(t) => setSelectedTableId(t.id)} />} />
        <Route path="orders" element={<ManagerOrdersPage />} />
        <Route path="staff" element={<ManagerStaffPage />} />
        <Route path="menu" element={<ManagerMenuPage />} />
        <Route path="analytics" element={<ManagerAnalyticsAndHardwarePage />} />
      </Routes>

      <Drawer
        open={Boolean(selectedTable)}
        onClose={() => setSelectedTableId(null)}
        title={selectedTable ? `${selectedTable.label} Inspection` : ''}
        subtitle={
          selectedTable
            ? `${selectedTable.zone} · Waiter: ${assignedWaiter?.fullName ?? 'Unassigned'}`
            : ''
        }
      >
        {selectedTable ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge status={selectedTable.status} />
              <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
                <Receipt className="h-4 w-4" />
                Printable Bill
              </Button>
            </div>

            <Card surface="ivory" className="space-y-1.5 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-brand-muted">Orders Subtotal</span>
                <span className="font-numeric font-bold">
                  {formatCurrency(breakdown.subtotal, activeRestaurant.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Taxes ({activeRestaurant.taxRatePercent}%)</span>
                <span className="font-numeric">
                  {formatCurrency(breakdown.taxAmount, activeRestaurant.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-brand-forest/10 pt-1.5 text-sm font-extrabold text-brand-forest">
                <span>Payable Total</span>
                <span className="font-numeric">
                  {formatCurrency(breakdown.finalAmount, activeRestaurant.currency)}
                </span>
              </div>
            </Card>

            {selectedBill ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => recordDemoPaymentPreview(selectedBill.id, 'cash')}
                >
                  Verify Cash (Preview)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    applyDemoDiscountPreview(selectedBill.id, 100, 'Manager courtesy adjustment')
                  }
                >
                  Apply ₹100 Discount
                </Button>
              </div>
            ) : null}

            {selectedTable.status === 'occupied' ? (
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  closeTableSessionPreview(selectedTable.id);
                  setSelectedTableId(null);
                }}
              >
                Close Table Session (Preview)
              </Button>
            ) : null}

            <div className="space-y-2 border-t border-stone-100 pt-3">
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-brand-muted">
                Active Table Orders ({selectedOrders.length})
              </h4>
              {selectedOrders.map((o) => (
                <div key={o.id} className="rounded-xl border border-stone-200 p-3 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span>{o.orderNumber}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-brand-muted">
                    {o.courses.map((c) => `${c.courseType}: ${c.status}`).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Drawer>

      {selectedTable ? (
        <ReceiptModal
          open={receiptOpen}
          onClose={() => setReceiptOpen(false)}
          restaurant={activeRestaurant}
          tableNumber={selectedTable.tableNumber}
          bill={selectedBill}
          orders={selectedOrders}
        />
      ) : null}
    </DashboardSidebarShell>
  );
}
