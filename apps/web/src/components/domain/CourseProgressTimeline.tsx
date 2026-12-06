import { Clock, Flame, Lock, Play, Sparkles } from 'lucide-react';
import {
  COURSE_METADATA,
  sortCoursesByPriority,
  type CourseType,
  type Order,
} from '@smartserve/shared';
import { Badge, DietaryBadge, StatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function CourseProgressTimeline({
  order,
  mode,
  onReleaseCourse,
}: {
  order: Order;
  mode: 'customer' | 'manager';
  onReleaseCourse?: (orderId: string, courseType: CourseType) => void;
}) {
  const sortedCourses = sortCoursesByPriority(order.courses);

  return (
    <div className="space-y-3">
      {sortedCourses.map((course) => {
        const meta = COURSE_METADATA[course.courseType];
        const isHeld = course.status === 'held';
        const isStarterPriority = course.courseType === 'starters';

        return (
          <div
            key={course.id}
            className={`rounded-2xl border p-4 transition ${
              course.status === 'ready'
                ? 'border-emerald-300 bg-emerald-50/40'
                : isHeld
                  ? 'border-stone-200 bg-stone-50/70'
                  : 'border-brand-forest/15 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                    isStarterPriority
                      ? 'bg-brand-amber text-brand-forest'
                      : 'bg-brand-forest text-white'
                  }`}
                >
                  {course.priorityRank}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-sm font-bold text-brand-ink">
                      {meta.label}
                    </h4>
                    {isStarterPriority ? (
                      <Badge tone="amber">
                        <Flame className="h-3 w-3" />
                        Priority Course
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-brand-muted">{meta.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={course.status} />
                {!isHeld && course.status !== 'served' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-ivory px-2.5 py-0.5 text-[11px] font-semibold text-brand-forest tabular-nums">
                    <Clock className="h-3 w-3" />~{course.estimatedPrepMinutes}m est.
                  </span>
                ) : null}
              </div>
            </div>

            <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5">
              {course.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-numeric font-bold text-brand-forest">
                      {item.quantity}×
                    </span>
                    <span className="font-medium text-brand-ink">{item.itemNameSnapshot}</span>
                    <DietaryBadge type={item.dietaryTypeSnapshot} />
                  </div>
                  {item.specialInstructions ? (
                    <span className="text-[11px] italic text-brand-muted">
                      “{item.specialInstructions}”
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            {isHeld && onReleaseCourse ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-amber/40 bg-amber-50/70 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-950">
                  <Lock className="h-3.5 w-3.5 text-amber-700" />
                  {course.courseType === 'main_course'
                    ? 'Held until starters finish — or release now when ready.'
                    : 'Scheduled for later — request when ready for dessert.'}
                </span>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => onReleaseCourse(order.id, course.courseType)}
                >
                  {course.courseType === 'desserts' ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Request Dessert
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      {mode === 'customer' ? 'Start Main Course' : 'Fire Course'}
                    </>
                  )}
                </Button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
