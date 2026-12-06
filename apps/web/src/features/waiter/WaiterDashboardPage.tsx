import { useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Play,
  Radio,
  Utensils,
} from 'lucide-react';
import {
  formatElapsedTime,
  SERVICE_REQUEST_LABELS,
  type RestaurantTable,
  type ServiceRequestStatus,
} from '@smartserve/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { WaiterPwaShell } from '../../components/layout/WaiterPwaShell';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

export function WaiterDashboardPage() {
  const {
    tables,
    staff,
    activeWaiterId,
    serviceRequests,
    updateServiceRequestStatus,
    orders,
    updateCourseStatus,
  } = useDemoPreview();

  const [tab, setTab] = useState<'new' | 'active' | 'completed'>('new');
  const [selectedTable, setSelectedTable] = useState<RestaurantTable | null>(null);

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
          currentWaiter.assignedTableIds.includes(r.tableId),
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

  const countByStatus = (statuses: ServiceRequestStatus[]) =>
    waiterRequests.filter((r) => statuses.includes(r.status)).length;

  return (
    <WaiterPwaShell>
      <div className="space-y-5">
        {/* Assigned Tables Strip */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-brand-ink">
              Your Assigned Tables
            </h2>
            <span className="text-xs text-brand-muted">Tap a table for active orders</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {assignedTables.map((table) => {
              const tableReqCount = waiterRequests.filter(
                (r) => r.tableId === table.id && r.status !== 'completed',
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
                    {table.status}
                  </span>
                </button>
              );
            })}
          </div>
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
                  {(req.status === 'accepted' || req.status === 'in_progress') ? (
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
        title={selectedTable ? `${selectedTable.label} Overview` : ''}
        subtitle={selectedTable ? `${selectedTable.zone} · ${selectedTable.capacity} Seats` : ''}
      >
        {selectedTable ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-brand-muted">Table Status</span>
              <StatusBadge status={selectedTable.status} />
            </div>
            <div className="space-y-2 border-t border-stone-100 pt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-muted">
                Active Orders
              </p>
              {orders.filter((o) => o.tableId === selectedTable.id).length === 0 ? (
                <p className="text-xs text-brand-muted">No active orders on this table.</p>
              ) : (
                orders
                  .filter((o) => o.tableId === selectedTable.id)
                  .map((o) => (
                    <div key={o.id} className="rounded-xl bg-brand-ivory p-2.5 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{o.orderNumber}</span>
                        <StatusBadge status={o.status} />
                      </div>
                      <p className="mt-1 text-brand-muted">
                        {o.courses.length} course(s) · Est. {o.estimatedPrepMinutes}m
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </WaiterPwaShell>
  );
}
