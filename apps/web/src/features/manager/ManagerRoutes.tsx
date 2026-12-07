import React, { useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  Clock,
  Cpu,
  CreditCard,
  LayoutDashboard,
  Pencil,
  Plus,
  Receipt,
  Search,
  Star,
  Table2,
  Trash2,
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
  type MenuItem,
  type RestaurantTable,
  type ServiceRequestType,
} from '@hotelos/shared';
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
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { ManagerBillingPage } from './ManagerBillingPage';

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
  const {
    staff,
    tables,
    waiterAssignments,
    serviceRequests,
    assignWaiterToTable,
    toggleWaiterOnline,
  } = useDemoPreview();
  const waiters = staff.filter((s) => s.roleCode === 'waiter');
  const zones = Array.from(new Set(tables.map((t) => t.zone)));
  const unassignedCount = tables.filter(
    (t) => !waiterAssignments.find((a) => a.tableId === t.id && a.isPrimary && a.isActive),
  ).length;

  const waiterForTable = (tableId: string) => {
    const assignment = waiterAssignments.find(
      (a) => a.tableId === tableId && a.isPrimary && a.isActive,
    );
    return staff.find((s) => s.id === assignment?.waiterMemberId) ?? null;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {staff.map((member) => {
          const pendingForWaiter = serviceRequests.filter(
            (r) => r.assignedWaiterId === member.id && r.status !== 'completed',
          ).length;
          const assignedTableLabels = tables
            .filter((t) => member.assignedTableIds.includes(t.id))
            .map((t) => t.label)
            .join(', ');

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
                <div className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5 text-xs text-brand-muted">
                  <p>
                    Assigned Tables:{' '}
                    <strong className="text-brand-ink">
                      {member.assignedTableIds.length}
                      {assignedTableLabels ? ` · ${assignedTableLabels}` : ''}
                    </strong>
                  </p>
                  <p>
                    Pending Service Requests:{' '}
                    <strong className="text-amber-700">{pendingForWaiter}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleWaiterOnline(member.id)}
                    className="mt-1 rounded-lg border border-brand-forest/20 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-forest hover:bg-brand-ivory"
                  >
                    Set {member.isOnline ? 'offline' : 'online'}
                  </button>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      <Card className="border-brand-forest/20">
        <CardHeader
          title="Waiter assignment"
          subtitle="Calls from a table go only to the waiter assigned to it."
          action={
            <Badge tone={unassignedCount ? 'amber' : 'emerald'}>
              {unassignedCount
                ? `${unassignedCount} table${unassignedCount === 1 ? '' : 's'} unassigned`
                : 'Every table covered'}
            </Badge>
          }
          className="mb-4"
        />

        <ol className="mb-5 grid gap-2 rounded-xl bg-brand-ivory p-3 text-[11px] text-brand-muted sm:grid-cols-3">
          <li>
            <strong className="text-brand-ink">1.</strong> Pick a waiter for each table.
          </li>
          <li>
            <strong className="text-brand-ink">2.</strong> Guests tap “Call Waiter” at their table.
          </li>
          <li>
            <strong className="text-brand-ink">3.</strong> Only that table’s waiter is alerted.
          </li>
        </ol>

        <div className="space-y-6">
          {zones.map((zone) => {
            const zoneTables = tables.filter((t) => t.zone === zone);

            return (
              <div key={zone} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-extrabold text-brand-forest">{zone}</h3>
                  <select
                    aria-label={`Assign all tables in ${zone}`}
                    value=""
                    onChange={(event) => {
                      const waiterId = event.target.value;
                      if (!waiterId) return;
                      zoneTables.forEach((table) => assignWaiterToTable(table.id, waiterId));
                    }}
                    className="rounded-lg border border-brand-forest/20 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-brand-forest"
                  >
                    <option value="">Assign whole zone…</option>
                    {waiters.map((waiter) => (
                      <option key={waiter.id} value={waiter.id}>
                        {waiter.fullName}
                        {waiter.isOnline ? '' : ' (offline)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {zoneTables.map((table) => {
                    const assignment = waiterAssignments.find(
                      (a) => a.tableId === table.id && a.isPrimary && a.isActive,
                    );
                    const waiter = waiterForTable(table.id);
                    const openCalls = serviceRequests.filter(
                      (r) => r.tableId === table.id && r.status !== 'completed',
                    ).length;

                    return (
                      <div
                        key={table.id}
                        className={`rounded-xl border px-3 py-2.5 ${
                          waiter ? 'border-stone-200' : 'border-amber-300 bg-amber-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display text-sm font-bold text-brand-ink">
                            {table.label}
                          </p>
                          <div className="flex items-center gap-1.5">
                            {openCalls > 0 ? <Badge tone="amber">{openCalls} open</Badge> : null}
                            <StatusBadge status={table.status} />
                          </div>
                        </div>

                        <label className="mt-2 block text-[10px] font-bold uppercase tracking-wide text-brand-muted">
                          {waiter
                            ? `Call alerts → ${waiter.fullName.split(' ')[0]}`
                            : 'Needs a waiter'}
                        </label>
                        <select
                          aria-label={`Assign waiter for ${table.label}`}
                          value={assignment?.waiterMemberId ?? ''}
                          onChange={(event) => assignWaiterToTable(table.id, event.target.value)}
                          className={`mt-1 w-full rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                            waiter
                              ? 'border-brand-forest/20 bg-brand-ivory text-brand-forest'
                              : 'border-amber-400 bg-white text-amber-900'
                          }`}
                        >
                          <option value="">Unassigned</option>
                          {waiters.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.fullName}
                              {option.isOnline ? '' : ' (offline)'}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[10px] text-brand-muted">
                          {waiter
                            ? waiter.isOnline
                              ? 'Online · gets the alert instantly'
                              : 'Offline · alert waits in their list'
                            : 'Calls from this table show as unassigned'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

interface MenuDraft {
  name: string;
  description: string;
  price: string;
  prepTime: string;
  categoryId: string;
  courseType: CourseType;
  dietaryType: DietaryType;
  imageUrl: string;
  tags: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
}

const EMPTY_MENU_DRAFT: MenuDraft = {
  name: '',
  description: '',
  price: '320',
  prepTime: '15',
  categoryId: '',
  courseType: 'starters',
  dietaryType: 'veg',
  imageUrl: '/images/menu/paneer-tikka.jpg',
  tags: '',
  isAvailable: true,
  isFeatured: false,
  isPopular: false,
};

function ManagerMenuPage() {
  const {
    categories,
    menuItems,
    activeRestaurant,
    toggleMenuItemAvailability,
    addMenuItemPreview,
    updateMenuItem,
    deleteMenuItem,
    addMenuCategory,
    updateMenuCategory,
  } = useDemoPreview();
  const { pushToast } = useToast();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<MenuDraft>(EMPTY_MENU_DRAFT);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryCourse, setNewCategoryCourse] = useState<CourseType>('main_course');

  const openAdd = () => {
    setEditingId(null);
    setDraft({
      ...EMPTY_MENU_DRAFT,
      categoryId:
        categoryFilter !== 'all' ? categoryFilter : (categories[0]?.id ?? ''),
    });
    setEditorOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setDraft({
      name: item.name,
      description: item.description,
      price: String(item.price),
      prepTime: String(item.prepTimeMinutes),
      categoryId: item.categoryId,
      courseType: item.courseType,
      dietaryType: item.dietaryType,
      imageUrl: item.imageUrl,
      tags: item.tags.join(', '),
      isAvailable: item.isAvailable,
      isFeatured: item.isFeatured,
      isPopular: item.isPopular,
    });
    setEditorOpen(true);
  };

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const name = draft.name.trim();
    const description = draft.description.trim();
    if (!name || !description) return;

    const payload = {
      name,
      description,
      price: Math.max(0, Number(draft.price) || 0),
      imageUrl: draft.imageUrl.trim() || '/images/menu/paneer-tikka.jpg',
      dietaryType: draft.dietaryType,
      courseType: draft.courseType,
      prepTimeMinutes: Math.max(1, Number(draft.prepTime) || 10),
      isAvailable: draft.isAvailable,
      isFeatured: draft.isFeatured,
      isPopular: draft.isPopular,
      tags: draft.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      categoryId: draft.categoryId || categories[0]?.id || '',
    };

    if (editingId) {
      updateMenuItem(editingId, payload);
      pushToast({ tone: 'demo', title: `${payload.name} updated` });
    } else {
      addMenuItemPreview(payload);
    }
    setEditorOpen(false);
    setEditingId(null);
  };

  const handleAddCategory = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newCategoryName.trim()) return;
    addMenuCategory({ name: newCategoryName, defaultCourse: newCategoryCourse });
    setNewCategoryName('');
  };

  const visibleItems = menuItems.filter((item) => {
    if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
    const query = search.trim().toLowerCase();
    if (
      query &&
      !item.name.toLowerCase().includes(query) &&
      !item.description.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const groupedItems = [
    ...categories.map((category) => ({
      category,
      items: visibleItems.filter((item) => item.categoryId === category.id),
    })),
    {
      category: null,
      items: visibleItems.filter(
        (item) => !categories.some((category) => category.id === item.categoryId),
      ),
    },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-ink">Menu, Prices & Sections</h2>
          <p className="text-xs text-brand-muted">
            Add dishes, change prices, mark items sold out and organise the guest menu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCategoryModalOpen(true)}>
            <UtensilsCrossed className="h-4 w-4" />
            Menu sections
          </Button>
          <Button variant="accent" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add dish
          </Button>
        </div>
      </div>

      <Card className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search dishes by name or description"
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-brand-forest focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by menu section"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-brand-forest"
          >
            <option value="all">All sections ({menuItems.length})</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} ({menuItems.filter((item) => item.categoryId === category.id).length})
              </option>
            ))}
          </select>
        </div>
        <p className="text-[11px] text-brand-muted">
          Tip: edit a price below and click outside the box to save it instantly.
        </p>
      </Card>

      {groupedItems.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-5 w-5" />}
          title="No dishes match this view"
          description="Clear the search or add a new dish to this menu section."
          action={
            <Button variant="outline" size="sm" onClick={() => { setSearch(''); setCategoryFilter('all'); }}>
              Clear filters
            </Button>
          }
        />
      ) : (
        groupedItems.map((group) => (
          <section key={group.category?.id ?? 'uncategorised'} className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-brand-forest/10 pb-1.5">
              <h3 className="font-display text-base font-extrabold text-brand-forest">
                {group.category?.name ?? 'Other dishes'}
              </h3>
              <span className="text-[11px] text-brand-muted">
                {group.items.length} {group.items.length === 1 ? 'dish' : 'dishes'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {group.items.map((item) => (
                <Card key={item.id} className="space-y-3 p-4">
                  <div className="flex gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className={`h-20 w-20 shrink-0 rounded-xl object-cover ${
                        item.isAvailable ? '' : 'opacity-50 grayscale'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-display text-sm font-bold text-brand-ink">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleMenuItemAvailability(item.id)}
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            item.isAvailable
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {item.isAvailable ? 'Available' : 'Sold out'}
                        </button>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-brand-muted">
                        {item.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <DietaryBadge type={item.dietaryType} />
                        <Badge tone="neutral">{item.courseType.replace('_', ' ')}</Badge>
                        <span className="text-[11px] text-brand-muted">{item.prepTimeMinutes}m prep</span>
                        {item.isFeatured ? <Badge tone="amber">Featured</Badge> : null}
                        {item.isPopular ? <Badge tone="forest">Popular</Badge> : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                    <label className="flex items-center gap-1.5 text-sm font-bold text-brand-forest">
                      ₹
                      <input
                        key={item.price}
                        type="number"
                        min={0}
                        defaultValue={item.price}
                        aria-label={`Price for ${item.name}`}
                        onBlur={(event) => {
                          const nextPrice = Math.max(0, Number(event.target.value) || 0);
                          if (nextPrice === item.price) return;
                          updateMenuItem(item.id, { price: nextPrice });
                          pushToast({
                            tone: 'demo',
                            title: `${item.name} is now ${formatCurrency(nextPrice, activeRestaurant.currency)}`,
                          });
                        }}
                        className="w-20 rounded-lg border border-brand-forest/20 bg-brand-ivory px-2 py-1 font-numeric text-sm font-bold text-brand-forest focus:border-brand-forest focus:outline-none"
                      />
                    </label>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={item.isFeatured ? 'Remove from featured' : 'Mark as featured'}
                        onClick={() => updateMenuItem(item.id, { isFeatured: !item.isFeatured })}
                      >
                        <Star
                          className={`h-4 w-4 ${
                            item.isFeatured ? 'fill-brand-amber text-brand-amber' : 'text-brand-muted'
                          }`}
                        />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${item.name}`}
                        className="text-rose-700"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit dish' : 'Add a new dish'}
        subtitle="Changes appear on the guest menu right away."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="font-semibold">Dish name</label>
            <input
              required
              value={draft.name}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              placeholder="e.g. Truffle Dal Makhani"
            />
          </div>
          <div>
            <label className="font-semibold">Description shown to guests</label>
            <textarea
              required
              rows={3}
              value={draft.description}
              onChange={(event) =>
                setDraft((current) => ({ ...current, description: event.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              placeholder="Ingredients, preparation style, what makes it special"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold">Price (₹)</label>
              <input
                type="number"
                min={0}
                required
                value={draft.price}
                onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold">Prep time (minutes)</label>
              <input
                type="number"
                min={1}
                value={draft.prepTime}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, prepTime: event.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="font-semibold">Menu section</label>
              <select
                value={draft.categoryId}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, categoryId: event.target.value }))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold">Kitchen course</label>
              <select
                value={draft.courseType}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    courseType: event.target.value as CourseType,
                  }))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {COURSE_TYPES.map((course) => (
                  <option key={course} value={course}>
                    {course.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold">Dietary</label>
              <select
                value={draft.dietaryType}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    dietaryType: event.target.value as DietaryType,
                  }))
                }
                className="mt-1 w-full rounded-xl border border-stone-200 px-2 py-2"
              >
                {DIETARY_TYPES.map((diet) => (
                  <option key={diet} value={diet}>
                    {diet.replace('_', '-')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold">Photo URL</label>
            <div className="mt-1 flex items-center gap-2">
              <img
                src={draft.imageUrl || '/images/menu/paneer-tikka.jpg'}
                alt="Dish preview"
                className="h-12 w-12 rounded-lg object-cover"
              />
              <input
                value={draft.imageUrl}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, imageUrl: event.target.value }))
                }
                className="w-full rounded-xl border border-stone-200 px-3 py-2"
                placeholder="/images/menu/paneer-tikka.jpg"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold">Tags (comma separated)</label>
            <input
              value={draft.tags}
              onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
              placeholder="Chef Special, Tandoor"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDraft((current) => ({ ...current, isAvailable: !current.isAvailable }))}
              className={`rounded-xl border px-2 py-2 font-bold ${
                draft.isAvailable
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-stone-50 text-stone-600'
              }`}
            >
              {draft.isAvailable ? 'Available' : 'Sold out'}
            </button>
            <button
              type="button"
              onClick={() => setDraft((current) => ({ ...current, isFeatured: !current.isFeatured }))}
              className={`rounded-xl border px-2 py-2 font-bold ${
                draft.isFeatured
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-stone-200 bg-stone-50 text-stone-600'
              }`}
            >
              {draft.isFeatured ? 'Featured' : 'Not featured'}
            </button>
            <button
              type="button"
              onClick={() => setDraft((current) => ({ ...current, isPopular: !current.isPopular }))}
              className={`rounded-xl border px-2 py-2 font-bold ${
                draft.isPopular
                  ? 'border-brand-forest/30 bg-brand-forest text-white'
                  : 'border-stone-200 bg-stone-50 text-stone-600'
              }`}
            >
              {draft.isPopular ? 'Popular' : 'Not popular'}
            </button>
          </div>

          <Button type="submit" variant="accent" fullWidth size="lg">
            {editingId ? 'Save changes' : 'Add dish to menu'}
          </Button>
        </form>
      </Modal>

      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Menu sections"
        subtitle="Sections help guests browse faster. Drag-free ordering: lowest number shows first."
      >
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="space-y-2 rounded-xl border border-stone-200 p-3">
            <p className="text-xs font-bold text-brand-ink">Add a section</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                placeholder="e.g. Desserts"
                className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
              <select
                aria-label="Default kitchen course for the new section"
                value={newCategoryCourse}
                onChange={(event) => setNewCategoryCourse(event.target.value as CourseType)}
                className="rounded-xl border border-stone-200 px-2 py-2 text-sm"
              >
                {COURSE_TYPES.map((course) => (
                  <option key={course} value={course}>
                    {course.replace('_', ' ')}
                  </option>
                ))}
              </select>
              <Button type="submit" variant="accent" size="sm" className="h-10 px-4">
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            {categories.map((category) => {
              const dishCount = menuItems.filter((item) => item.categoryId === category.id).length;
              return (
                <div
                  key={category.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 p-2.5"
                >
                  <input
                    value={category.name}
                    onChange={(event) =>
                      updateMenuCategory(category.id, { name: event.target.value })
                    }
                    aria-label={`Rename ${category.name}`}
                    className="min-w-0 flex-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-sm font-semibold"
                  />
                  <span className="text-[11px] text-brand-muted">{dishCount} dishes</span>
                  <button
                    type="button"
                    onClick={() => updateMenuCategory(category.id, { isActive: !category.isActive })}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      category.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {category.isActive ? 'Shown to guests' : 'Hidden'}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-brand-muted">
            Deleting dishes is permanent. Hidden sections keep their dishes but guests will not see
            them.
          </p>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove this dish?"
        subtitle="Guests will no longer see it on the menu."
        maxWidth="max-w-sm"
      >
        <p className="rounded-xl bg-brand-ivory px-3 py-2 text-sm font-semibold text-brand-ink">
          {deleteTarget?.name}
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="outline" fullWidth onClick={() => setDeleteTarget(null)}>
            Keep dish
          </Button>
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              if (deleteTarget) deleteMenuItem(deleteTarget.id);
              setDeleteTarget(null);
            }}
          >
            Delete dish
          </Button>
        </div>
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
      { to: '/manager/billing', label: 'Platform Billing', icon: <CreditCard className="h-4 w-4" /> },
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
        <Route path="billing" element={<ManagerBillingPage />} />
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
