import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  Lock,
  Play,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import {
  COURSE_METADATA,
  formatElapsedTime,
  SERVICE_REQUEST_LABELS,
  sortCoursesByPriority,
  type CourseStatus,
  type CourseType,
  type Order,
  type OrderItemStatus,
  type ServiceRequest,
} from '@hotelos/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { useStaffAuth } from '../../state/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import { useRestaurantRealtime } from '../../lib/realtime';
import { playKitchenChime } from '../../lib/audioAlert';
import { KdsShell } from '../../components/layout/KdsShell';
import { Badge, DietaryBadge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

type KdsFilter = 'active' | 'received' | 'accepted' | 'preparing' | 'ready' | 'served';

function KdsTicketCard({
  order,
  nowMs,
  tableRequests,
  busyKey,
  onAccept,
  onReleaseCourse,
  onUpdateCourse,
  onToggleItemReady,
}: {
  order: Order;
  nowMs: number;
  tableRequests: ServiceRequest[];
  busyKey: string | null;
  onAccept: (orderId: string) => void;
  onReleaseCourse: (orderId: string, courseType: CourseType) => void;
  onUpdateCourse: (orderId: string, courseId: string, status: CourseStatus) => void;
  onToggleItemReady: (orderId: string, courseId: string, itemId: string, nextStatus: OrderItemStatus) => void;
}) {
  const [requestsExpanded, setRequestsExpanded] = useState(false);
  const isNew = order.status === 'received';
  const sortedCourses = sortCoursesByPriority(order.courses);
  const hasStarterActive = sortedCourses.some(
    (c) => c.courseType === 'starters' && ['pending', 'preparing'].includes(c.status),
  );

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-4 shadow-card transition ${
        isNew
          ? 'border-brand-amber bg-[#363936] ring-1 ring-brand-amber/60'
          : hasStarterActive
            ? 'border-amber-500/40 bg-[#303432]'
            : 'border-white/10 bg-[#303432]'
      }`}
    >
      <div>
        {/* Ticket Header */}
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-brand-amber px-2.5 py-1 font-display text-base font-extrabold text-brand-forest">
                T-{order.tableNumber}
              </span>
              <div>
                <p className="font-display text-sm font-bold text-white">{order.orderNumber}</p>
                <p className="text-[11px] text-stone-400">
                  {new Date(order.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {order.guestDisplayName}
                </p>
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="inline-flex items-center gap-1 rounded-lg bg-black/35 px-2.5 py-1 font-numeric text-xs font-bold text-brand-amber">
              <Clock className="h-3.5 w-3.5" />
              {formatElapsedTime(order.createdAt, nowMs)}
            </div>
            <p className="mt-1 text-[10px] text-stone-400">
              Est. {order.estimatedPrepMinutes}m
            </p>
          </div>
        </div>

        {/* Status & Expandable Table Service Requests */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={order.status} dark />
          {tableRequests.length > 0 ? (
            <button
              type="button"
              onClick={() => setRequestsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100"
            >
              <BellRing className="h-3 w-3" />
              {tableRequests.length} Table Request(s)
              <ChevronDown
                className={`h-3 w-3 transition-transform ${requestsExpanded ? 'rotate-180' : ''}`}
              />
            </button>
          ) : null}
        </div>

        {requestsExpanded && tableRequests.length > 0 ? (
          <div className="mt-2 space-y-1 rounded-xl border border-amber-400/30 bg-black/25 p-2.5 text-[11px] text-stone-200">
            <p className="font-bold uppercase tracking-wider text-brand-amber">
              Additional Table Requests
            </p>
            {tableRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between gap-2">
                <span>
                  • {SERVICE_REQUEST_LABELS[req.requestType]}
                  {req.quantity ? ` × ${req.quantity}` : ''}
                  {req.notes ? ` (${req.notes})` : ''}
                </span>
                <span className="capitalize text-stone-400">{req.status.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        ) : null}

        {order.specialNotes ? (
          <div className="mt-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <strong>Note:</strong> {order.specialNotes}
          </div>
        ) : null}

        {/* Courses */}
        <div className="mt-3 space-y-2.5">
          {sortedCourses.map((course) => {
            const meta = COURSE_METADATA[course.courseType];
            const isStarter = course.courseType === 'starters';
            const canToggleItems = course.status === 'preparing';

            return (
              <div
                key={course.id}
                className={`rounded-xl border p-3 ${
                  course.status === 'ready'
                    ? 'border-emerald-500/40 bg-emerald-950/35'
                    : course.status === 'held'
                      ? 'border-white/10 bg-black/25'
                      : isStarter
                        ? 'border-brand-amber/50 bg-brand-amber/10'
                        : 'border-white/15 bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {isStarter ? <Flame className="h-3.5 w-3.5 text-brand-amber" /> : null}
                    <span className="font-display text-xs font-extrabold uppercase tracking-wider text-stone-100">
                      {meta.label}
                    </span>
                    {isStarter ? (
                      <span className="rounded bg-brand-amber px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-brand-forest">
                        Priority
                      </span>
                    ) : null}
                  </div>
                  <StatusBadge status={course.status} dark />
                </div>

                <ul className="mt-2 space-y-1.5">
                  {course.items.map((item) => {
                    const itemIsReady = item.status === 'ready' || item.status === 'served';
                    return (
                      <li key={item.id} className="text-xs text-stone-100">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-medium ${itemIsReady ? 'line-through opacity-75' : ''}`}>
                            <strong className="font-numeric text-brand-amber">
                              {item.quantity}×
                            </strong>{' '}
                            {item.itemNameSnapshot}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <DietaryBadge type={item.dietaryTypeSnapshot} />
                            {canToggleItems ? (
                              <button
                                type="button"
                                disabled={busyKey === item.id}
                                onClick={() =>
                                  onToggleItemReady(
                                    order.id,
                                    course.id,
                                    item.id,
                                    itemIsReady ? 'preparing' : 'ready',
                                  )
                                }
                                title="Mark item ready"
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${
                                  itemIsReady
                                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                    : 'border-white/20 bg-white/5 text-stone-300 hover:bg-white/15'
                                }`}
                              >
                                <Check className="h-3 w-3" />
                                {itemIsReady ? 'Ready' : 'Done'}
                              </button>
                            ) : null}
                          </div>
                        </div>
                        {item.specialInstructions ? (
                          <p className="pl-5 text-[11px] italic text-amber-200">
                            “{item.specialInstructions}”
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>

                {/* Course Kitchen Action Bar */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {course.status === 'held' ? (
                    <Button
                      size="sm"
                      variant="kds"
                      fullWidth
                      loading={busyKey === `${order.id}:${course.courseType}`}
                      onClick={() => onReleaseCourse(order.id, course.courseType)}
                    >
                      <Lock className="h-3.5 w-3.5 text-brand-amber" />
                      Release / Fire {meta.shortLabel}
                    </Button>
                  ) : null}
                  {course.status === 'pending' || course.status === 'released' ? (
                    <Button
                      size="sm"
                      variant="accent"
                      fullWidth
                      loading={busyKey === course.id}
                      onClick={() => onUpdateCourse(order.id, course.id, 'preparing')}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start {meta.shortLabel}
                    </Button>
                  ) : null}
                  {course.status === 'preparing' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      fullWidth
                      loading={busyKey === course.id}
                      onClick={() => onUpdateCourse(order.id, course.id, 'ready')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark {meta.shortLabel} Ready
                    </Button>
                  ) : null}
                  {course.status === 'ready' ? (
                    <Button
                      size="sm"
                      variant="kds"
                      fullWidth
                      loading={busyKey === course.id}
                      onClick={() => onUpdateCourse(order.id, course.id, 'served')}
                    >
                      Confirm Handed Off / Served
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {isNew ? (
        <div className="mt-4 border-t border-white/10 pt-3">
          <Button
            variant="accent"
            fullWidth
            loading={busyKey === `accept:${order.id}`}
            onClick={() => onAccept(order.id)}
          >
            Accept Order & Prioritize Starters
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function KitchenDisplayPage() {
  const {
    orders: demoOrders,
    serviceRequests: demoRequests,
    kdsSoundEnabled,
    acceptOrder: acceptDemoOrder,
    releaseCourse: releaseDemoCourse,
    updateCourseStatus: updateDemoCourseStatus,
    updateOrderItemStatus: updateDemoItemStatus,
  } = useDemoPreview();
  const { profile, isDemoPreviewMode } = useStaffAuth();
  const { pushToast } = useToast();

  const useLiveApi = !isDemoPreviewMode && Boolean(profile?.restaurantId);

  const [liveOrders, setLiveOrders] = useState<Order[]>([]);
  const [liveRequests, setLiveRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(useLiveApi);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<KdsFilter>('active');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchLiveQueue = useCallback(async () => {
    if (!useLiveApi) return;
    try {
      const res = await apiRequest<{
        orders: Order[];
        activeServiceRequests: ServiceRequest[];
      }>('/kitchen/queue');
      setLiveOrders((prev) => {
        if (kdsSoundEnabled && res.orders.length > prev.length && prev.length > 0) {
          playKitchenChime('order');
        }
        return res.orders;
      });
      setLiveRequests(res.activeServiceRequests);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load kitchen queue');
    } finally {
      setLoading(false);
    }
  }, [kdsSoundEnabled, useLiveApi]);

  useEffect(() => {
    if (useLiveApi) {
      void fetchLiveQueue();
    }
  }, [fetchLiveQueue, useLiveApi]);

  useRestaurantRealtime(profile?.restaurantId, fetchLiveQueue, useLiveApi);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const orders = useLiveApi ? liveOrders : demoOrders;
  const serviceRequests = useLiveApi ? liveRequests : demoRequests;

  const handleAccept = async (orderId: string) => {
    if (!useLiveApi) {
      acceptDemoOrder(orderId);
      return;
    }
    setBusyKey(`accept:${orderId}`);
    try {
      await apiRequest(`/kitchen/orders/${orderId}/accept`, { method: 'PATCH' });
      await fetchLiveQueue();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not accept order',
        description: err instanceof Error ? err.message : 'Server error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReleaseCourse = async (orderId: string, courseType: CourseType) => {
    if (!useLiveApi) {
      releaseDemoCourse(orderId, courseType, 'chef');
      return;
    }
    setBusyKey(`${orderId}:${courseType}`);
    try {
      await apiRequest(`/kitchen/orders/${orderId}/courses/${courseType}/release`, {
        method: 'POST',
      });
      await fetchLiveQueue();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not release course',
        description: err instanceof Error ? err.message : 'Server error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateCourse = async (orderId: string, courseId: string, status: CourseStatus) => {
    if (!useLiveApi) {
      updateDemoCourseStatus(orderId, courseId, status);
      return;
    }
    setBusyKey(courseId);
    try {
      await apiRequest(`/kitchen/courses/${courseId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await fetchLiveQueue();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update course status',
        description: err instanceof Error ? err.message : 'Server error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleItemReady = async (
    orderId: string,
    courseId: string,
    itemId: string,
    nextStatus: OrderItemStatus,
  ) => {
    if (!useLiveApi) {
      updateDemoItemStatus(orderId, courseId, itemId, nextStatus);
      return;
    }
    setBusyKey(itemId);
    try {
      await apiRequest(`/kitchen/items/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await fetchLiveQueue();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update dish status',
        description: err instanceof Error ? err.message : 'Server error',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const activeOrders = orders.filter(
    (o) => !['served', 'completed', 'cancelled'].includes(o.status),
  );
  const heldCoursesCount = orders.reduce(
    (sum, o) => sum + o.courses.filter((c) => c.status === 'held').length,
    0,
  );

  const visibleOrders = orders.filter((o) => {
    if (filter === 'active') return !['served', 'completed', 'cancelled'].includes(o.status);
    if (filter === 'preparing') return o.status === 'preparing' || o.status === 'partially_ready';
    if (filter === 'served') return o.status === 'served' || o.status === 'completed';
    return o.status === filter;
  });

  const tabs: Array<{ id: KdsFilter; label: string; count: number }> = [
    { id: 'active', label: 'All Active', count: activeOrders.length },
    {
      id: 'received',
      label: 'Incoming',
      count: orders.filter((o) => o.status === 'received').length,
    },
    {
      id: 'accepted',
      label: 'Accepted',
      count: orders.filter((o) => o.status === 'accepted').length,
    },
    {
      id: 'preparing',
      label: 'Preparing',
      count: orders.filter((o) => ['preparing', 'partially_ready'].includes(o.status)).length,
    },
    { id: 'ready', label: 'Ready', count: orders.filter((o) => o.status === 'ready').length },
    {
      id: 'served',
      label: 'Completed',
      count: orders.filter((o) => ['served', 'completed'].includes(o.status)).length,
    },
  ];

  return (
    <KdsShell activeCount={activeOrders.length} heldCoursesCount={heldCoursesCount}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                filter === t.id
                  ? 'bg-brand-amber text-brand-forest'
                  : 'border border-white/10 bg-white/5 text-stone-300 hover:bg-white/10'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-numeric text-[11px] ${
                  filter === t.id ? 'bg-brand-forest text-white' : 'bg-black/30 text-stone-200'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {useLiveApi ? (
          <Button size="sm" variant="kds" onClick={() => void fetchLiveQueue()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Queue
          </Button>
        ) : null}
      </div>

      {errorMsg ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-2xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
      ) : visibleOrders.length === 0 ? (
        <EmptyState
          dark
          icon={<Utensils className="h-6 w-6" />}
          title="No tickets in this kitchen lane"
          description="Incoming customer orders automatically synchronize here grouped by course priority."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((order) => (
            <KdsTicketCard
              key={order.id}
              order={order}
              nowMs={nowMs}
              busyKey={busyKey}
              tableRequests={serviceRequests.filter(
                (r) =>
                  r.tableId === order.tableId &&
                  r.status !== 'completed' &&
                  r.status !== 'cancelled',
              )}
              onAccept={(oid) => void handleAccept(oid)}
              onReleaseCourse={(oid, courseType) => void handleReleaseCourse(oid, courseType)}
              onUpdateCourse={(oid, cid, status) => void handleUpdateCourse(oid, cid, status)}
              onToggleItemReady={(oid, cid, itemId, nextStatus) =>
                void handleToggleItemReady(oid, cid, itemId, nextStatus)
              }
            />
          ))}
        </div>
      )}
    </KdsShell>
  );
}
