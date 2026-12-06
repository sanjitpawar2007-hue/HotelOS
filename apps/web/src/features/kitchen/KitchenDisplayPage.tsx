import { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Flame, Lock, Play, Utensils } from 'lucide-react';
import {
  COURSE_METADATA,
  formatElapsedTime,
  sortCoursesByPriority,
  type Order,
} from '@smartserve/shared';
import { useDemoPreview } from '../../state/DemoPreviewContext';
import { KdsShell } from '../../components/layout/KdsShell';
import { Badge, DietaryBadge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';

type KdsFilter = 'active' | 'received' | 'accepted' | 'preparing' | 'ready' | 'served';

function KdsTicketCard({
  order,
  nowMs,
  tablePendingRequests,
  onAccept,
  onReleaseCourse,
  onUpdateCourse,
}: {
  order: Order;
  nowMs: number;
  tablePendingRequests: number;
  onAccept: (orderId: string) => void;
  onReleaseCourse: (orderId: string, courseType: Order['courses'][number]['courseType']) => void;
  onUpdateCourse: (
    orderId: string,
    courseId: string,
    status: Order['courses'][number]['status'],
  ) => void;
}) {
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

        {/* Status & Service Ping Row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={order.status} dark />
          {tablePendingRequests > 0 ? (
            <Badge tone="amber">
              <BellRing className="h-3 w-3" />
              {tablePendingRequests} Table Request(s)
            </Badge>
          ) : null}
        </div>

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
                  {course.items.map((item) => (
                    <li key={item.id} className="text-xs text-stone-100">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          <strong className="font-numeric text-brand-amber">
                            {item.quantity}×
                          </strong>{' '}
                          {item.itemNameSnapshot}
                        </span>
                        <DietaryBadge type={item.dietaryTypeSnapshot} />
                      </div>
                      {item.specialInstructions ? (
                        <p className="pl-5 text-[11px] italic text-amber-200">
                          “{item.specialInstructions}”
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>

                {/* Course Kitchen Action Bar */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {course.status === 'held' ? (
                    <Button
                      size="sm"
                      variant="kds"
                      fullWidth
                      onClick={() => onReleaseCourse(order.id, course.courseType)}
                    >
                      <Lock className="h-3.5 w-3.5 text-brand-amber" />
                      Release / Fire {meta.shortLabel}
                    </Button>
                  ) : null}
                  {(course.status === 'pending' || course.status === 'released') ? (
                    <Button
                      size="sm"
                      variant="accent"
                      fullWidth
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
          <Button variant="accent" fullWidth onClick={() => onAccept(order.id)}>
            Accept Order & Prioritize Starters
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function KitchenDisplayPage() {
  const { orders, serviceRequests, acceptOrder, releaseCourse, updateCourseStatus } =
    useDemoPreview();
  const [filter, setFilter] = useState<KdsFilter>('active');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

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
      <div className="mb-5 flex flex-wrap gap-2">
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

      {visibleOrders.length === 0 ? (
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
              tablePendingRequests={
                serviceRequests.filter(
                  (r) => r.tableId === order.tableId && r.status !== 'completed',
                ).length
              }
              onAccept={acceptOrder}
              onReleaseCourse={(oid, courseType) => releaseCourse(oid, courseType, 'chef')}
              onUpdateCourse={updateCourseStatus}
            />
          ))}
        </div>
      )}
    </KdsShell>
  );
}
