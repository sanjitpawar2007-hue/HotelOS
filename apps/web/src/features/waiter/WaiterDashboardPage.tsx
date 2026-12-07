import { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Minus,
  Play,
  Plus,
  Radio,
  Search,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import {
  formatCurrency,
  formatElapsedTime,
  SERVICE_REQUEST_LABELS,
  type MenuItem,
  type Order,
  type RestaurantTable,
  type ServiceRequestStatus,
} from '@hotelos/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { WaiterPwaShell } from '../../components/layout/WaiterPwaShell';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

const CANCELLATION_REASONS = [
  'Guest changed their mind',
  'Ordered by mistake',
  'Duplicate order',
  'Guest left the table',
  'Item not available',
];

function isOrderEditable(order: Order): boolean {
  return !['ready', 'served', 'completed', 'cancelled'].includes(order.status);
}

export function WaiterDashboardPage() {
  const {
    tables,
    staff,
    activeWaiterId,
    serviceRequests,
    updateServiceRequestStatus,
    orders,
    updateCourseStatus,
    menuItems,
    categories,
    activeRestaurant,
    submitWaiterOrder,
    adjustOrderItemQuantity,
    cancelOrder,
  } = useDemoPreview();

  const [tab, setTab] = useState<'new' | 'active' | 'completed'>('new');
  const [selectedTable, setSelectedTable] = useState<RestaurantTable | null>(null);

  const [builderTable, setBuilderTable] = useState<RestaurantTable | null>(null);
  const [builderQty, setBuilderQty] = useState<Record<string, number>>({});
  const [builderNotes, setBuilderNotes] = useState('');
  const [builderSearch, setBuilderSearch] = useState('');
  const [builderCategory, setBuilderCategory] = useState('all');

  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState(CANCELLATION_REASONS[0]!);
  const [cancelNote, setCancelNote] = useState('');

  const currentWaiter =
    staff.find((s) => s.id === activeWaiterId && s.roleCode === 'waiter') ??
    staff.find((s) => s.roleCode === 'waiter')!;

  const assignedTables = tables.filter((t) =>
    currentWaiter.assignedTableIds.includes(t.id),
  );

  // Route strictly to the assigned waiter's tables
  const waiterRequests = useMemo(
    () =>
      serviceRequests.filter(
        (r) =>
          r.assignedWaiterId === currentWaiter.id ||
          // Unassigned calls on my tables still need an owner.
          (!r.assignedWaiterId && currentWaiter.assignedTableIds.includes(r.tableId)),
      ),
    [currentWaiter.assignedTableIds, currentWaiter.id, serviceRequests],
  );

  const filteredRequests = waiterRequests.filter((r) => {
    if (tab === 'new') return r.status === 'new';
    if (tab === 'active') return r.status === 'accepted' || r.status === 'in_progress';
    return r.status === 'completed';
  });

  const readyCoursesToServe = orders.flatMap((o) =>
    o.courses
      .filter(
        (c) =>
          c.status === 'ready' && currentWaiter.assignedTableIds.includes(o.tableId),
      )
      .map((c) => ({ order: o, course: c })),
  );

  const liveOrders = orders.filter(
    (o) =>
      currentWaiter.assignedTableIds.includes(o.tableId) &&
      !['completed', 'cancelled'].includes(o.status),
  );

  const selectedTableOrders = selectedTable
    ? orders.filter((o) => o.tableId === selectedTable.id)
    : [];

  const builderItems = menuItems.filter((item) => {
    if (!item.isAvailable) return false;
    if (builderCategory !== 'all' && item.categoryId !== builderCategory) return false;
    const query = builderSearch.trim().toLowerCase();
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query)
    );
  });

  const builderLines = Object.entries(builderQty).filter(([, qty]) => qty > 0);
  const builderCount = builderLines.reduce((sum, [, qty]) => sum + qty, 0);
  const builderSubtotal = builderLines.reduce((sum, [itemId, qty]) => {
    const item = menuItems.find((menuItem) => menuItem.id === itemId);
    return sum + (item?.price ?? 0) * qty;
  }, 0);

  const countByStatus = (statuses: ServiceRequestStatus[]) =>
    waiterRequests.filter((r) => statuses.includes(r.status)).length;

  const openBuilder = (table: RestaurantTable) => {
    setBuilderQty({});
    setBuilderNotes('');
    setBuilderSearch('');
    setBuilderCategory('all');
    setBuilderTable(table);
  };

  const setLineQuantity = (itemId: string, quantity: number) => {
    setBuilderQty((prev) => ({ ...prev, [itemId]: Math.max(0, quantity) }));
  };

  const handleSubmitBuilder = () => {
    if (!builderTable) return;
    const items = builderLines.map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    const created = submitWaiterOrder({
      tableId: builderTable.id,
      items,
      notes: builderNotes,
    });
    if (!created) return;
    const table = builderTable;
    setBuilderTable(null);
    setBuilderQty({});
    setBuilderNotes('');
    setSelectedTable(table);
  };

  const handleCancel = () => {
    if (!cancelTarget) return;
    const reason = cancelNote.trim()
      ? `${cancelReason} — ${cancelNote.trim()}`
      : cancelReason;
    cancelOrder(cancelTarget.id, reason);
    setCancelTarget(null);
    setCancelNote('');
  };

  return (
    <WaiterPwaShell>
      <div className="space-y-5">
        {/* Assigned Tables Strip */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-brand-ink">
              Your Assigned Tables
            </h2>
            <span className="text-xs text-brand-muted">Tap a table to take or edit orders</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {assignedTables.map((table) => {
              const tableReqCount = waiterRequests.filter(
                (r) => r.tableId === table.id && r.status !== 'completed',
              ).length;
              const tableOrderCount = orders.filter(
                (o) =>
                  o.tableId === table.id &&
                  !['completed', 'cancelled'].includes(o.status),
              ).length;
              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => setSelectedTable(table)}
                  className={`flex shrink-0 flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition ${
                    table.status === 'occupied'
                      ? 'border-brand-forest bg-white shadow-card'
                      : 'border-brand-forest/10 bg-white/60 text-brand-muted'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-3">
                    <span className="font-display text-sm font-extrabold text-brand-forest">
                      T-{table.tableNumber}
                    </span>
                    {tableReqCount > 0 ? (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-amber px-1 text-[10px] font-bold text-brand-forest">
                        {tableReqCount}
                      </span>
                    ) : null}
                  </div>
                  <span className="mt-1 text-[10px] font-medium capitalize text-brand-muted">
                    {table.status} · {tableOrderCount} order{tableOrderCount === 1 ? '' : 's'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Orders taken by this waiter */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-brand-ink">Your Active Orders</h2>
            <span className="text-xs text-brand-muted">{liveOrders.length} live</span>
          </div>
          {liveOrders.length === 0 ? (
            <Card className="p-3.5 text-xs text-brand-muted">
              No live orders. Tap a table and choose <strong>Take order</strong> for guests
              ordering verbally.
            </Card>
          ) : (
            <div className="space-y-2">
              {liveOrders.slice(0, 5).map((order) => (
                <Card key={order.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-brand-ink">
                      {order.orderNumber} · Table {order.tableNumber}
                    </p>
                    <p className="truncate text-[11px] text-brand-muted">
                      {order.courses
                        .flatMap((course) => course.items)
                        .map((item) => `${item.quantity}× ${item.itemNameSnapshot}`)
                        .join(', ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={order.status} />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const table = tables.find((t) => t.id === order.tableId);
                        if (table) setSelectedTable(table);
                      }}
                    >
                      Manage
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Ready Courses Pickup Alert */}
        {readyCoursesToServe.length > 0 ? (
          <section className="space-y-2">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-emerald-800">
              <Utensils className="h-4 w-4" />
              Kitchen Ready for Pickup ({readyCoursesToServe.length})
            </h2>
            {readyCoursesToServe.map(({ order, course }) => (
              <Card
                key={course.id}
                className="flex items-center justify-between gap-3 border-emerald-300 bg-emerald-50/70 p-3.5"
              >
                <div>
                  <p className="font-display text-sm font-bold text-brand-forest">
                    Table {order.tableNumber} · {course.courseType.replace('_', ' ')} Ready
                  </p>
                  <p className="text-xs text-brand-muted">
                    {course.items.map((i) => `${i.quantity}× ${i.itemNameSnapshot}`).join(', ')}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => updateCourseStatus(order.id, course.id, 'served')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Served
                </Button>
              </Card>
            ))}
          </section>
        ) : null}

        {/* Service Request Filter Tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'new' ? 'bg-brand-forest text-white' : 'text-brand-muted'
            }`}
          >
            New ({countByStatus(['new'])})
          </button>
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'active' ? 'bg-brand-forest text-white' : 'text-brand-muted'
            }`}
          >
            In Progress ({countByStatus(['accepted', 'in_progress'])})
          </button>
          <button
            type="button"
            onClick={() => setTab('completed')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'completed' ? 'bg-brand-forest text-white' : 'text-brand-muted'
            }`}
          >
            History ({countByStatus(['completed'])})
          </button>
        </div>

        {/* Service Request Cards */}
        <section className="space-y-3">
          {filteredRequests.length === 0 ? (
            <EmptyState
              icon={<BellRing className="h-5 w-5" />}
              title={`No ${tab} requests`}
              description="Requests from your assigned tables appear here automatically."
            />
          ) : (
            filteredRequests.map((req) => (
              <Card key={req.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-brand-forest px-2.5 py-1 font-display text-sm font-extrabold text-white">
                        Table {req.tableNumber}
                      </span>
                      <span className="font-display text-base font-bold text-brand-ink">
                        {SERVICE_REQUEST_LABELS[req.requestType]}
                        {req.quantity ? ` × ${req.quantity}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-2 text-[11px] text-brand-muted">
                      <Clock className="h-3 w-3" />
                      {formatElapsedTime(req.createdAt)} ago
                      {req.isSimulated ? (
                        <Badge tone="amber">Simulated Hardware</Badge>
                      ) : req.source === 'hardware_button' ? (
                        <Badge tone="blue">
                          <Radio className="h-3 w-3" />
                          Table Button
                        </Badge>
                      ) : (
                        <span>· Guest Mobile</span>
                      )}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                {req.notes ? (
                  <p className="rounded-xl bg-brand-ivory px-3 py-2 text-xs text-brand-ink">
                    {req.notes}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  {req.status === 'new' ? (
                    <Button
                      variant="accent"
                      fullWidth
                      onClick={() => updateServiceRequestStatus(req.id, 'accepted')}
                    >
                      <Check className="h-4 w-4" />
                      Accept Request
                    </Button>
                  ) : null}
                  {req.status === 'accepted' ? (
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => updateServiceRequestStatus(req.id, 'in_progress')}
                    >
                      <Play className="h-4 w-4" />
                      Mark In Progress
                    </Button>
                  ) : null}
                  {req.status === 'accepted' || req.status === 'in_progress' ? (
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => updateServiceRequestStatus(req.id, 'completed')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Completed
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))
          )}
        </section>
      </div>

      {/* Table Detail Modal */}
      <Modal
        open={Boolean(selectedTable)}
        onClose={() => setSelectedTable(null)}
        title={selectedTable ? `${selectedTable.label} Orders` : ''}
        subtitle={
          selectedTable
            ? `${selectedTable.zone} · ${selectedTable.capacity} seats · edit quantities or cancel below`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {selectedTable ? (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-brand-muted">Table Status</span>
              <StatusBadge status={selectedTable.status} />
            </div>

            <Button variant="accent" fullWidth size="lg" onClick={() => openBuilder(selectedTable)}>
              <Plus className="h-4 w-4" />
              Take order (guest ordered verbally)
            </Button>

            <div className="space-y-2 border-t border-stone-100 pt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                Table Orders ({selectedTableOrders.filter((o) => o.status !== 'cancelled').length})
              </p>
              {selectedTableOrders.length === 0 ? (
                <p className="text-xs text-brand-muted">No orders on this table yet.</p>
              ) : (
                selectedTableOrders.map((order) => {
                  const editable = isOrderEditable(order);
                  const items = order.courses.flatMap((course) => course.items);
                  return (
                    <div
                      key={order.id}
                      className={`space-y-2 rounded-xl border p-3 text-xs ${
                        order.status === 'cancelled'
                          ? 'border-rose-200 bg-rose-50/40'
                          : 'border-stone-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-brand-ink">{order.orderNumber}</p>
                          <p className="text-[11px] text-brand-muted">
                            {order.placedByRole === 'waiter' ? 'Taken by staff' : 'Guest order'} ·{' '}
                            {formatCurrency(order.totalAmount, activeRestaurant.currency)}
                          </p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <div className="space-y-1.5">
                        {items.map((item) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate">{item.itemNameSnapshot}</span>
                            <span className="font-numeric text-brand-muted">
                              {formatCurrency(
                                item.unitPriceSnapshot * item.quantity,
                                activeRestaurant.currency,
                              )}
                            </span>
                            {editable ? (
                              <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    adjustOrderItemQuantity(order.id, item.id, -1)
                                  }
                                  disabled={item.quantity <= 1}
                                  aria-label={`Remove one ${item.itemNameSnapshot}`}
                                  className="flex h-6 w-6 items-center justify-center rounded disabled:opacity-30"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-5 text-center font-numeric font-bold">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustOrderItemQuantity(order.id, item.id, 1)}
                                  aria-label={`Add one ${item.itemNameSnapshot}`}
                                  className="flex h-6 w-6 items-center justify-center rounded text-brand-forest disabled:opacity-30"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <span className="font-numeric font-bold">{item.quantity}×</span>
                            )}
                          </div>
                        ))}
                      </div>

                      {order.specialNotes ? (
                        <p className="rounded-lg bg-brand-ivory px-2 py-1.5 text-[11px] text-brand-ink">
                          Note: {order.specialNotes}
                        </p>
                      ) : null}

                      {order.status === 'cancelled' ? (
                        <p className="text-[11px] text-rose-700">
                          Cancelled{order.cancellationReason ? `: ${order.cancellationReason}` : ''}
                        </p>
                      ) : editable ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(order);
                            setCancelReason(CANCELLATION_REASONS[0]!);
                            setCancelNote('');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:underline"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel this order
                        </button>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Verbal Order Builder */}
      <Modal
        open={Boolean(builderTable)}
        onClose={() => setBuilderTable(null)}
        title={builderTable ? `Take order · ${builderTable.label}` : 'Take order'}
        subtitle="For guests who order verbally. Items go straight to the kitchen and the table bill."
        maxWidth="max-w-2xl"
      >
        {builderTable ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" />
              <input
                type="search"
                value={builderSearch}
                onChange={(event) => setBuilderSearch(event.target.value)}
                placeholder="Search the menu"
                className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-forest focus:outline-none"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setBuilderCategory('all')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  builderCategory === 'all'
                    ? 'bg-brand-forest text-white'
                    : 'border border-brand-forest/15 bg-white text-brand-ink'
                }`}
              >
                All
              </button>
              {categories
                .filter((category) => category.isActive)
                .map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setBuilderCategory(category.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      builderCategory === category.id
                        ? 'bg-brand-forest text-white'
                        : 'border border-brand-forest/15 bg-white text-brand-ink'
                    }`}
                  >
                    {category.name}
                  </button>
                ))}
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {builderItems.length === 0 ? (
                <p className="rounded-xl bg-brand-ivory px-3 py-3 text-xs text-brand-muted">
                  No available dishes match this search.
                </p>
              ) : (
                builderItems.map((item: MenuItem) => {
                  const quantity = builderQty[item.id] ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-ink">{item.name}</p>
                        <p className="text-[11px] capitalize text-brand-muted">
                          {formatCurrency(item.price, activeRestaurant.currency)} ·{' '}
                          {item.courseType.replace('_', ' ')}
                        </p>
                      </div>
                      {quantity === 0 ? (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setLineQuantity(item.id, 1)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Add
                        </Button>
                      ) : (
                        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-brand-forest/20 bg-brand-ivory px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => setLineQuantity(item.id, quantity - 1)}
                            aria-label={`Remove one ${item.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white shadow-sm"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center font-numeric text-sm font-bold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLineQuantity(item.id, quantity + 1)}
                            aria-label={`Add one more ${item.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-forest text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-brand-ink">
                Kitchen note (optional)
              </label>
              <textarea
                rows={2}
                value={builderNotes}
                onChange={(event) => setBuilderNotes(event.target.value)}
                placeholder="e.g. No onion, serve starters together"
                className="mt-1 w-full rounded-xl border border-stone-200 p-2.5 text-xs focus:border-brand-forest focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-brand-ivory px-3 py-2 text-xs">
              <span className="font-semibold text-brand-ink">
                {builderCount} item{builderCount === 1 ? '' : 's'}
              </span>
              <span className="font-numeric text-sm font-extrabold text-brand-forest">
                {formatCurrency(builderSubtotal, activeRestaurant.currency)}
              </span>
            </div>

            <Button
              variant="accent"
              size="lg"
              fullWidth
              disabled={builderCount === 0}
              onClick={handleSubmitBuilder}
            >
              <Utensils className="h-4 w-4" />
              Send order to kitchen
            </Button>
          </div>
        ) : null}
      </Modal>

      {/* Cancel Order Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={cancelTarget ? `Cancel ${cancelTarget.orderNumber}?` : 'Cancel order'}
        subtitle="The order is removed from the kitchen queue and the guest bill. This cannot be undone."
        maxWidth="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold">Reason</label>
            <select
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            >
              {CANCELLATION_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold">Note for the manager (optional)</label>
            <textarea
              rows={2}
              value={cancelNote}
              onChange={(event) => setCancelNote(event.target.value)}
              placeholder="Any detail the manager should know"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" fullWidth onClick={() => setCancelTarget(null)}>
              Keep order
            </Button>
            <Button variant="danger" fullWidth onClick={handleCancel}>
              <Trash2 className="h-4 w-4" />
              Cancel order
            </Button>
          </div>
        </div>
      </Modal>
    </WaiterPwaShell>
  );
}
