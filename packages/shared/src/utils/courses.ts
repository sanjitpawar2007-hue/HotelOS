import type { CourseStatus, CourseType, OrderStatus } from '../constants/domain.js';
import type { OrderCourse as OrderCourseModel } from '../types/models.js';

export const COURSE_PRIORITY: Record<CourseType, 1 | 2 | 3> = {
  starters: 1,
  main_course: 2,
  desserts: 3,
};

/**
 * Computes initial course lifecycle statuses when an order is created.
 * Starters receive priority; Main Course and Desserts are held if Starters are present.
 */
export function getInitialCourseState(
  courseType: CourseType,
  allOrderCourses: CourseType[],
): { status: CourseStatus; releaseMode: OrderCourseModel['releaseMode'] } {
  const hasStarters = allOrderCourses.includes('starters');
  const hasMain = allOrderCourses.includes('main_course');

  if (courseType === 'starters') {
    return { status: 'pending', releaseMode: 'immediate' };
  }

  if (courseType === 'main_course') {
    if (hasStarters) {
      return { status: 'held', releaseMode: 'hold_until_previous_ready' };
    }
    return { status: 'pending', releaseMode: 'immediate' };
  }

  // desserts
  if (hasStarters || hasMain) {
    return { status: 'held', releaseMode: 'hold_until_previous_ready' };
  }
  return { status: 'pending', releaseMode: 'immediate' };
}

/**
 * Derives overall order status from its individual courses so partial serving
 * never prematurely closes the whole order.
 */
export function deriveOrderStatusFromCourses(
  courses: Pick<OrderCourseModel, 'status'>[],
  isAccepted: boolean,
): OrderStatus {
  const active = courses.filter((c) => c.status !== 'cancelled');
  if (active.length === 0) return 'cancelled';

  const allServed = active.every((c) => c.status === 'served');
  if (allServed) return 'served';

  const allReadyOrServed = active.every((c) => c.status === 'ready' || c.status === 'served');
  if (allReadyOrServed) return 'ready';

  const anyReadyOrServed = active.some((c) => c.status === 'ready' || c.status === 'served');
  if (anyReadyOrServed) return 'partially_ready';

  const anyPreparing = active.some((c) => c.status === 'preparing');
  if (anyPreparing) return 'preparing';

  return isAccepted ? 'accepted' : 'received';
}

export function sortCoursesByPriority<T extends { courseType: CourseType }>(courses: T[]): T[] {
  return [...courses].sort((a, b) => COURSE_PRIORITY[a.courseType] - COURSE_PRIORITY[b.courseType]);
}
