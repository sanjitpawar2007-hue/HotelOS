import crypto from 'node:crypto';
import {
  calculateTaxBreakdown,
  COURSE_PRIORITY,
  DEMO_ANALYTICS,
  DEMO_AUDIT_LOGS,
  DEMO_BILLS,
  DEMO_CATEGORIES,
  DEMO_DEVICES,
  DEMO_GUEST_SESSIONS,
  DEMO_HOTELS,
  DEMO_MENU_ITEMS,
  DEMO_ORDERS,
  DEMO_PAYMENTS,
  DEMO_PLANS,
  DEMO_SERVICE_REQUESTS,
  DEMO_STAFF,
  DEMO_TABLE_SESSIONS,
  DEMO_TABLES,
  DEMO_WAITER_ASSIGNMENTS,
  deriveOrderStatusFromCourses,
  estimatePrepMinutes,
  getInitialCourseState,
  roundMoney,
  type AnalyticsSnapshot,
  type AuditLog,
  type Bill,
  type CourseStatus,
  type CourseType,
  type GuestSession,
  type MenuCategory,
  type MenuItem,
  type Order,
  type OrderCourse,
  type OrderItemStatus,
  type Payment,
  type PaymentMethod,
  type Restaurant,
  type RestaurantTable,
  type RoleCode,
  type ServiceRequest,
  type ServiceRequestSource,
  type ServiceRequestStatus,
  type ServiceRequestType,
  type StaffMember,
  type SubscriptionPlan,
  type TableDevice,
  type TableSession,
  type WaiterAssignment,
} from '@hotelos/shared';
import { ApiError } from './errors.js';
import type {
  CustomerSessionState,
  SmartServeStore,
  StaffAuthContext,
} from './storeTypes.js';
import {
  sha256Hex,
  signGuestToken,
  type GuestTokenPayload,
} from '../utils/guestToken.js';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class MemoryStore implements SmartServeStore {
  readonly mode = 'memory' as const;

  private restaurants: Restaurant[] = clone(DEMO_HOTELS);
  private plans: SubscriptionPlan[] = clone(DEMO_PLANS);
  private tables: RestaurantTable[] = clone(DEMO_TABLES);
  private tableSessions: Array<TableSession & { channelSecret: string }> = clone(
    DEMO_TABLE_SESSIONS,
  ).map((s) => ({ ...s, channelSecret: `sec-${s.id.slice(0, 8)}` }));
  private guestSessions: GuestSession[] = clone(DEMO_GUEST_SESSIONS);
  private categories: MenuCategory[] = clone(DEMO_CATEGORIES);
  private menuItems: MenuItem[] = clone(DEMO_MENU_ITEMS);
  private orders: Array<Order & { idempotencyKey?: string }> = clone(DEMO_ORDERS);
  private staff: StaffMember[] = clone(DEMO_STAFF);
  private waiterAssignments: WaiterAssignment[] = clone(DEMO_WAITER_ASSIGNMENTS);
  private serviceRequests: Array<ServiceRequest & { idempotencyKey?: string }> = clone(
    DEMO_SERVICE_REQUESTS,
  );
  private devices: Array<TableDevice & { apiKeyHash: string }> = clone(DEMO_DEVICES).map(
    (d) => ({ ...d, apiKeyHash: sha256Hex('test-device-secret') }),
  );
  private bills: Bill[] = clone(DEMO_BILLS);
  private payments: Payment[] = clone(DEMO_PAYMENTS);
  private auditLogs: AuditLog[] = clone(DEMO_AUDIT_LOGS);

  private testStaffTokens = new Map<string, StaffAuthContext>();

  constructor() {
    for (const member of this.staff) {
      this.testStaffTokens.set(`test-token-${member.roleCode}-${member.staffCode}`, {
        userId: member.profileId,
        email: member.email,
        fullName: member.fullName,
        isSuperAdmin: false,
        memberId: member.id,
        restaurantId: member.restaurantId,
        roleCode: member.roleCode,
        assignedTableIds: member.assignedTableIds,
      });
    }
    this.testStaffTokens.set('test-token-super-admin', {
      userId: '99999999-0000-4000-8000-000000000001',
      email: 'super@smartserve.test',
      fullName: 'Platform Operator',
      isSuperAdmin: true,
      memberId: null,
      restaurantId: null,
      roleCode: 'super_admin',
      assignedTableIds: [],
    });
  }

  private pushAudit(
    restaurantId: string,
    actorName: string,
    actorRole: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Record<string, unknown> = {},
  ): void {
    this.auditLogs.unshift({
      id: crypto.randomUUID(),
      restaurantId,
      actorName,
      actorRole,
      action,
      entityType,
      entityId,
      metadata,
      createdAt: new Date().toISOString(),
    });
  }

  async verifyStaffBearerToken(token: string): Promise<StaffAuthContext> {
    const found = this.testStaffTokens.get(token);
    if (!found) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired staff bearer token');
    }
    if (found.memberId) {
      const liveMember = this.staff.find((s) => s.id === found.memberId);
      if (!liveMember || !liveMember.isActive) {
        throw new ApiError(403, 'FORBIDDEN', 'Staff membership is inactive');
      }
      return { ...found, assignedTableIds: liveMember.assignedTableIds };
    }
    return found;
  }

  async verifyGuestClaims(claims: GuestTokenPayload) {
    const table = this.tables.find(
      (t) => t.id === claims.tid && t.restaurantId === claims.rid,
    );
    if (!table || table.qrVersion !== claims.qrv) {
      throw new ApiError(401, 'QR_ROTATED', 'Table QR code has been rotated or is invalid');
    }
    const session = this.tableSessions.find(
      (s) =>
        s.id === claims.sid &&
        s.tableId === table.id &&
        (s.status === 'active' || s.status === 'billing'),
    );
    if (!session) {
      throw new ApiError(401, 'SESSION_CLOSED', 'Table session has ended. Please scan again.');
    }
    const guest = this.guestSessions.find(
      (g) => g.id === claims.sub && g.tableSessionId === session.id,
    );
    if (!guest) {
      throw new ApiError(401, 'INVALID_GUEST', 'Guest session is not valid for this table');
    }
    return { table, session, guest };
  }

  async resolveQr(input: {
    qrToken: string;
    guestName?: string;
    existingGuestSessionId?: string;
  }) {
    const table = this.tables.find((t) => t.qrToken === input.qrToken);
    if (!table || table.status === 'inactive') {
      throw new ApiError(404, 'INVALID_QR', 'QR code not recognized or table inactive');
    }
    const restaurant = this.restaurants.find((r) => r.id === table.restaurantId);
    if (!restaurant || restaurant.status === 'suspended') {
      throw new ApiError(403, 'RESTAURANT_UNAVAILABLE', 'Restaurant is not active');
    }

    let session = this.tableSessions.find(
      (s) => s.tableId === table.id && (s.status === 'active' || s.status === 'billing'),
    );
    if (!session) {
      session = {
        id: crypto.randomUUID(),
        restaurantId: restaurant.id,
        tableId: table.id,
        sessionCode: `SESS-T${table.tableNumber}-${Math.floor(100 + Math.random() * 899)}`,
        channelSecret: crypto.randomBytes(16).toString('hex'),
        status: 'active',
        openedAt: new Date().toISOString(),
        closedAt: null,
        guestCount: 1,
        notes: null,
      };
      this.tableSessions.push(session);
      table.status = 'occupied';
    }

    let guest = input.existingGuestSessionId
      ? this.guestSessions.find(
          (g) => g.id === input.existingGuestSessionId && g.tableSessionId === session!.id,
        )
      : undefined;

    if (!guest) {
      const existingCount = this.guestSessions.filter(
        (g) => g.tableSessionId === session!.id,
      ).length;
      guest = {
        id: crypto.randomUUID(),
        restaurantId: restaurant.id,
        tableSessionId: session.id,
        displayName: input.guestName?.trim() || `Guest ${existingCount + 1}`,
        lastActiveAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      this.guestSessions.push(guest);
      session.guestCount = Math.max(session.guestCount, existingCount + 1);
    } else {
      guest.lastActiveAt = new Date().toISOString();
    }

    const guestToken = signGuestToken({
      sub: guest.id,
      sid: session.id,
      tid: table.id,
      rid: restaurant.id,
      qrv: table.qrVersion,
    });

    return {
      restaurant: clone(restaurant),
      table: clone(table),
      tableSession: clone({
        id: session.id,
        restaurantId: session.restaurantId,
        tableId: session.tableId,
        sessionCode: session.sessionCode,
        status: session.status,
        openedAt: session.openedAt,
        closedAt: session.closedAt,
        guestCount: session.guestCount,
        notes: session.notes,
      }),
      guestSession: clone(guest),
      guestToken,
      channelTopic: `session:${session.id}:${session.channelSecret}`,
    };
  }

  async getMenu(restaurantId: string) {
    return {
      categories: clone(
        this.categories
          .filter((c) => c.restaurantId === restaurantId && c.isActive)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      ),
      items: clone(
        this.menuItems
          .filter((m) => m.restaurantId === restaurantId)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      ),
    };
  }

  async getCustomerSessionState(claims: GuestTokenPayload): Promise<CustomerSessionState> {
    const { table, session, guest } = await this.verifyGuestClaims(claims);
    const restaurant = this.restaurants.find((r) => r.id === claims.rid)!;
    const sessionOrders = this.orders
      .filter((o) => o.tableSessionId === session.id)
      .map((o) => ({ ...clone(o), isMine: o.guestSessionId === guest.id }));
    const requests = this.serviceRequests
      .filter((r) => r.tableSessionId === session.id)
      .map((r) => clone(r));
    const bill = this.bills.find((b) => b.tableSessionId === session.id) ?? null;
    const billPayments = bill
      ? this.payments.filter((p) => p.billId === bill.id).map((p) => clone(p))
      : [];

    return {
      restaurant: clone(restaurant),
      table: clone(table),
      tableSession: clone(session),
      guestSessionId: guest.id,
      orders: sessionOrders,
      serviceRequests: requests,
      bill: bill ? clone(bill) : null,
      payments: billPayments,
    };
  }

  async placeOrder(input: {
    restaurantId: string;
    tableId: string;
    tableSessionId: string;
    guestSessionId: string | null;
    guestDisplayName: string;
    placedByRole: 'guest' | 'waiter' | 'manager';
    idempotencyKey: string;
    specialNotes?: string;
    items: Array<{ menuItemId: string; quantity: number; specialInstructions?: string }>;
  }) {
    const existing = this.orders.find(
      (o) => o.restaurantId === input.restaurantId && o.idempotencyKey === input.idempotencyKey,
    );
    if (existing) {
      return { order: clone(existing), deduplicated: true };
    }

    const restaurant = this.restaurants.find((r) => r.id === input.restaurantId);
    const table = this.tables.find(
      (t) => t.id === input.tableId && t.restaurantId === input.restaurantId,
    );
    if (!restaurant || !table) {
      throw new ApiError(404, 'NOT_FOUND', 'Restaurant or table not found');
    }

    const resolvedItems = input.items.map((line) => {
      const item = this.menuItems.find(
        (m) => m.id === line.menuItemId && m.restaurantId === input.restaurantId,
      );
      if (!item) {
        throw new ApiError(400, 'INVALID_MENU_ITEM', `Menu item ${line.menuItemId} not found`);
      }
      if (!item.isAvailable) {
        throw new ApiError(409, 'ITEM_UNAVAILABLE', `${item.name} is currently unavailable`);
      }
      return { item, quantity: line.quantity, instructions: line.specialInstructions?.trim() || null };
    });

    const byCourse = new Map<CourseType, typeof resolvedItems>();
    for (const entry of resolvedItems) {
      const list = byCourse.get(entry.item.courseType) ?? [];
      list.push(entry);
      byCourse.set(entry.item.courseType, list);
    }

    const presentCourses = Array.from(byCourse.keys());
    const activeBacklog = this.orders.filter(
      (o) =>
        o.restaurantId === input.restaurantId &&
        ['received', 'accepted', 'preparing'].includes(o.status),
    ).length;

    const orderId = crypto.randomUUID();
    const orderNumber = `ORD-${1045 + this.orders.length}`;

    const courses: OrderCourse[] = presentCourses.map((courseType) => {
      const courseEntries = byCourse.get(courseType)!;
      const courseId = crypto.randomUUID();
      const initial = getInitialCourseState(courseType, presentCourses);
      const estMins = estimatePrepMinutes({
        itemPrepMinutes: courseEntries.map((e) => e.item.prepTimeMinutes),
        activeKitchenBacklogCount: activeBacklog,
        coursePriorityRank: COURSE_PRIORITY[courseType],
      });
      return {
        id: courseId,
        restaurantId: input.restaurantId,
        orderId,
        courseType,
        priorityRank: COURSE_PRIORITY[courseType],
        status: initial.status,
        releaseMode: initial.releaseMode,
        estimatedPrepMinutes: estMins,
        estimatedReadyAt:
          initial.status === 'pending'
            ? new Date(Date.now() + estMins * 60_000).toISOString()
            : null,
        releasedAt: initial.status === 'pending' ? new Date().toISOString() : null,
        releasedByType: initial.status === 'pending' ? 'system' : null,
        startedAt: null,
        readyAt: null,
        servedAt: null,
        items: courseEntries.map((e) => ({
          id: crypto.randomUUID(),
          restaurantId: input.restaurantId,
          orderId,
          orderCourseId: courseId,
          menuItemId: e.item.id,
          itemNameSnapshot: e.item.name,
          unitPriceSnapshot: e.item.price,
          dietaryTypeSnapshot: e.item.dietaryType,
          prepTimeSnapshot: e.item.prepTimeMinutes,
          quantity: e.quantity,
          specialInstructions: e.instructions,
          status: 'pending',
        })),
      };
    });

    const subtotal = roundMoney(
      resolvedItems.reduce((sum, e) => sum + e.item.price * e.quantity, 0),
    );
    const breakdown = calculateTaxBreakdown(
      subtotal,
      restaurant.taxRatePercent,
      restaurant.serviceChargePercent,
    );
    const maxEta = Math.max(...courses.map((c) => c.estimatedPrepMinutes));

    const created: Order & { idempotencyKey?: string } = {
      id: orderId,
      restaurantId: input.restaurantId,
      tableId: table.id,
      tableNumber: table.tableNumber,
      tableSessionId: input.tableSessionId,
      guestSessionId: input.guestSessionId,
      guestDisplayName: input.guestDisplayName,
      placedByRole: input.placedByRole === 'manager' ? 'waiter' : input.placedByRole,
      orderNumber,
      idempotencyKey: input.idempotencyKey,
      status: 'received',
      subtotal: breakdown.subtotal,
      taxAmount: breakdown.taxAmount,
      totalAmount: breakdown.finalAmount,
      estimatedPrepMinutes: maxEta,
      estimatedReadyAt: new Date(Date.now() + maxEta * 60_000).toISOString(),
      specialNotes: input.specialNotes?.trim() || null,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      readyAt: null,
      servedAt: null,
      courses,
    };

    this.orders.unshift(created);
    this.pushAudit(
      input.restaurantId,
      input.guestDisplayName,
      input.placedByRole,
      'order.placed',
      'order',
      created.id,
      { orderNumber, tableNumber: table.tableNumber },
    );

    return { order: clone(created), deduplicated: false };
  }

  async releaseCourse(input: {
    restaurantId: string;
    orderId: string;
    courseType: CourseType;
    releasedByType: 'customer' | 'chef' | 'manager';
    restrictToTableSessionId?: string;
  }) {
    const order = this.orders.find(
      (o) => o.id === input.orderId && o.restaurantId === input.restaurantId,
    );
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (
      input.restrictToTableSessionId &&
      order.tableSessionId !== input.restrictToTableSessionId
    ) {
      throw new ApiError(403, 'FORBIDDEN', 'Cannot modify orders belonging to another table');
    }

    const course = order.courses.find((c) => c.courseType === input.courseType);
    if (!course) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course not found on order');
    if (course.status !== 'held') {
      throw new ApiError(409, 'INVALID_COURSE_STATE', `Course is already ${course.status}`);
    }

    course.status = 'released';
    course.releaseMode =
      input.releasedByType === 'customer' ? 'customer_requested' : 'manual_chef';
    course.releasedAt = new Date().toISOString();
    course.releasedByType = input.releasedByType;
    course.estimatedReadyAt = new Date(
      Date.now() + course.estimatedPrepMinutes * 60_000,
    ).toISOString();

    this.pushAudit(
      input.restaurantId,
      input.releasedByType,
      input.releasedByType,
      'course.released',
      'order_course',
      course.id,
      { orderId: order.id, courseType: course.courseType },
    );

    return clone(order);
  }

  async getKitchenQueue(restaurantId: string) {
    return {
      orders: clone(this.orders.filter((o) => o.restaurantId === restaurantId)),
      activeServiceRequests: clone(
        this.serviceRequests.filter(
          (r) => r.restaurantId === restaurantId && r.status !== 'completed' && r.status !== 'cancelled',
        ),
      ),
    };
  }

  async acceptOrder(restaurantId: string, orderId: string) {
    const order = this.orders.find(
      (o) => o.id === orderId && o.restaurantId === restaurantId,
    );
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (order.status === 'cancelled') {
      throw new ApiError(409, 'ORDER_CANCELLED', 'Cancelled orders cannot be accepted');
    }
    const nowIso = new Date().toISOString();
    order.status = order.status === 'received' ? 'accepted' : order.status;
    order.acceptedAt = order.acceptedAt ?? nowIso;
    for (const c of order.courses) {
      if (c.status === 'pending') {
        c.releasedAt = c.releasedAt ?? nowIso;
      }
    }
    return clone(order);
  }

  async updateCourseStatus(restaurantId: string, courseId: string, status: CourseStatus) {
    const order = this.orders.find(
      (o) =>
        o.restaurantId === restaurantId &&
        o.courses.some((c) => c.id === courseId),
    );
    if (!order) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Order course not found');
    const course = order.courses.find((c) => c.id === courseId)!;
    const nowIso = new Date().toISOString();
    course.status = status;
    if (status === 'preparing') course.startedAt = course.startedAt ?? nowIso;
    if (status === 'ready') course.readyAt = nowIso;
    if (status === 'served') course.servedAt = nowIso;

    const mappedItemStatus: OrderItemStatus =
      status === 'preparing'
        ? 'preparing'
        : status === 'ready'
          ? 'ready'
          : status === 'served'
            ? 'served'
            : status === 'cancelled'
              ? 'cancelled'
              : 'pending';
    for (const item of course.items) {
      item.status = mappedItemStatus;
    }

    order.acceptedAt = order.acceptedAt ?? nowIso;
    order.status = deriveOrderStatusFromCourses(order.courses, true);
    if (order.status === 'ready') order.readyAt = nowIso;
    if (order.status === 'served') order.servedAt = nowIso;
    return clone(order);
  }

  async updateOrderItemStatus(restaurantId: string, itemId: string, status: OrderItemStatus) {
    const order = this.orders.find(
      (o) =>
        o.restaurantId === restaurantId &&
        o.courses.some((c) => c.items.some((i) => i.id === itemId)),
    );
    if (!order) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Order item not found');
    const course = order.courses.find((c) => c.items.some((i) => i.id === itemId))!;
    const item = course.items.find((i) => i.id === itemId)!;
    item.status = status;

    const allReadyOrServed = course.items.every(
      (i) => i.status === 'ready' || i.status === 'served',
    );
    const anyPreparing = course.items.some((i) => i.status === 'preparing');
    if (allReadyOrServed && course.status !== 'served') {
      course.status = 'ready';
      course.readyAt = new Date().toISOString();
    } else if (anyPreparing && ['pending', 'released'].includes(course.status)) {
      course.status = 'preparing';
      course.startedAt = course.startedAt ?? new Date().toISOString();
    }
    order.status = deriveOrderStatusFromCourses(order.courses, Boolean(order.acceptedAt));
    return clone(order);
  }

  async getWaiterDashboard(restaurantId: string, waiterMemberId: string) {
    const waiter = this.staff.find(
      (s) => s.id === waiterMemberId && s.restaurantId === restaurantId,
    );
    if (!waiter) throw new ApiError(404, 'WAITER_NOT_FOUND', 'Waiter not found');

    const assignedTables = this.tables.filter(
      (t) => t.restaurantId === restaurantId && waiter.assignedTableIds.includes(t.id),
    );
    const requests = this.serviceRequests.filter(
      (r) =>
        r.restaurantId === restaurantId &&
        (r.assignedWaiterId === waiter.id ||
          (!r.assignedWaiterId && waiter.assignedTableIds.includes(r.tableId))),
    );
    const readyCourses = this.orders
      .filter(
        (o) => o.restaurantId === restaurantId && waiter.assignedTableIds.includes(o.tableId),
      )
      .flatMap((o) =>
        o.courses
          .filter((c) => c.status === 'ready')
          .map((c) => ({
            orderId: o.id,
            orderNumber: o.orderNumber,
            tableNumber: o.tableNumber,
            course: clone(c),
          })),
      );
    const liveOrders = this.orders.filter(
      (o) =>
        o.restaurantId === restaurantId &&
        waiter.assignedTableIds.includes(o.tableId) &&
        !['completed', 'cancelled'].includes(o.status),
    );

    return {
      waiter: clone(waiter),
      assignedTables: clone(assignedTables),
      serviceRequests: clone(requests),
      readyCourses,
      liveOrders: clone(liveOrders),
    };
  }

  async setWaiterOnline(restaurantId: string, memberId: string, isOnline: boolean) {
    const member = this.staff.find(
      (s) => s.id === memberId && s.restaurantId === restaurantId,
    );
    if (!member) throw new ApiError(404, 'STAFF_NOT_FOUND', 'Staff member not found');
    member.isOnline = isOnline;
    member.lastSeenAt = new Date().toISOString();
    return clone(member);
  }

  async adjustOrderItemQuantity(
    restaurantId: string,
    orderId: string,
    itemId: string,
    delta: number,
  ) {
    const order = this.orders.find(
      (o) => o.id === orderId && o.restaurantId === restaurantId,
    );
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (['ready', 'served', 'completed', 'cancelled'].includes(order.status)) {
      throw new ApiError(409, 'ORDER_LOCKED', 'Order can no longer be edited');
    }

    const restaurant = this.restaurants.find((r) => r.id === restaurantId)!;
    for (const course of order.courses) {
      const item = course.items.find((i) => i.id === itemId);
      if (item) {
        const nextQty = item.quantity + delta;
        if (nextQty <= 0) {
          course.items = course.items.filter((i) => i.id !== itemId);
        } else {
          item.quantity = nextQty;
        }
      }
    }
    order.courses = order.courses.filter((c) => c.items.length > 0);
    if (order.courses.length === 0) {
      throw new ApiError(409, 'LAST_ITEM', 'Cancel the order instead of removing the last item');
    }

    const subtotal = roundMoney(
      order.courses
        .flatMap((c) => c.items)
        .reduce((sum, i) => sum + i.unitPriceSnapshot * i.quantity, 0),
    );
    const breakdown = calculateTaxBreakdown(
      subtotal,
      restaurant.taxRatePercent,
      restaurant.serviceChargePercent,
    );
    order.subtotal = breakdown.subtotal;
    order.taxAmount = breakdown.taxAmount;
    order.totalAmount = breakdown.finalAmount;
    return clone(order);
  }

  async cancelOrder(
    restaurantId: string,
    orderId: string,
    reason: string,
    actorName: string,
    actorRole: string,
  ) {
    const order = this.orders.find(
      (o) => o.id === orderId && o.restaurantId === restaurantId,
    );
    if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (['served', 'completed'].includes(order.status)) {
      throw new ApiError(409, 'ALREADY_SERVED', 'Served orders cannot be cancelled');
    }
    order.status = 'cancelled';
    order.cancelledAt = new Date().toISOString();
    order.cancellationReason = reason;
    for (const course of order.courses) {
      course.status = 'cancelled';
      for (const item of course.items) item.status = 'cancelled';
    }
    this.pushAudit(restaurantId, actorName, actorRole, 'order.cancelled', 'order', order.id, {
      reason,
    });
    return clone(order);
  }

  async createServiceRequest(input: {
    restaurantId: string;
    tableId: string;
    tableSessionId?: string | null;
    guestSessionId?: string | null;
    requestType: ServiceRequestType;
    quantity?: number;
    notes?: string;
    source: ServiceRequestSource;
    idempotencyKey?: string;
    hardwareDeviceId?: string | null;
  }) {
    if (input.idempotencyKey) {
      const existing = this.serviceRequests.find(
        (r) =>
          r.restaurantId === input.restaurantId &&
          r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        return { request: clone(existing), deduplicated: true };
      }
    }

    const table = this.tables.find(
      (t) => t.id === input.tableId && t.restaurantId === input.restaurantId,
    );
    if (!table) throw new ApiError(404, 'TABLE_NOT_FOUND', 'Table not found');

    const assignment = this.waiterAssignments.find(
      (a) => a.tableId === table.id && a.isPrimary && a.isActive,
    );
    const assignedWaiter = assignment
      ? this.staff.find((s) => s.id === assignment.waiterMemberId) ?? null
      : null;

    const req: ServiceRequest & { idempotencyKey?: string } = {
      id: crypto.randomUUID(),
      restaurantId: input.restaurantId,
      tableId: table.id,
      tableNumber: table.tableNumber,
      tableSessionId: input.tableSessionId ?? null,
      guestSessionId: input.guestSessionId ?? null,
      requestType: input.requestType,
      quantity: input.quantity ?? null,
      notes: input.notes?.trim() || null,
      source: input.source,
      isSimulated: input.source === 'hardware_simulation',
      assignedWaiterId: assignedWaiter?.id ?? null,
      assignedWaiterName: assignedWaiter?.fullName ?? null,
      status: 'new',
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      inProgressAt: null,
      completedAt: null,
    };

    this.serviceRequests.unshift(req);
    return { request: clone(req), deduplicated: false };
  }

  async updateServiceRequestStatus(input: {
    restaurantId: string;
    requestId: string;
    status: ServiceRequestStatus;
    actorMemberId: string | null;
    actorRole: RoleCode;
  }) {
    const req = this.serviceRequests.find(
      (r) => r.id === input.requestId && r.restaurantId === input.restaurantId,
    );
    if (!req) throw new ApiError(404, 'REQUEST_NOT_FOUND', 'Service request not found');

    if (
      input.actorRole === 'waiter' &&
      req.assignedWaiterId &&
      req.assignedWaiterId !== input.actorMemberId
    ) {
      throw new ApiError(
        403,
        'WAITER_MISMATCH',
        'Waiters can only action service requests assigned to their own tables',
      );
    }

    const nowIso = new Date().toISOString();
    req.status = input.status;
    if (input.status === 'accepted') req.acceptedAt = req.acceptedAt ?? nowIso;
    if (input.status === 'in_progress') req.inProgressAt = req.inProgressAt ?? nowIso;
    if (input.status === 'completed') req.completedAt = nowIso;
    return clone(req);
  }

  async getManagerOverview(restaurantId: string) {
    const restaurant = this.restaurants.find((r) => r.id === restaurantId);
    if (!restaurant) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    return {
      restaurant: clone(restaurant),
      tables: clone(this.tables.filter((t) => t.restaurantId === restaurantId)),
      tableSessions: clone(this.tableSessions.filter((s) => s.restaurantId === restaurantId)),
      orders: clone(this.orders.filter((o) => o.restaurantId === restaurantId)),
      serviceRequests: clone(
        this.serviceRequests.filter((r) => r.restaurantId === restaurantId),
      ),
      staff: clone(this.staff.filter((s) => s.restaurantId === restaurantId)),
      waiterAssignments: clone(
        this.waiterAssignments.filter((w) => w.restaurantId === restaurantId),
      ),
      bills: clone(this.bills.filter((b) => b.restaurantId === restaurantId)),
      payments: clone(this.payments.filter((p) => p.restaurantId === restaurantId)),
    };
  }

  async assignWaiterToTable(
    restaurantId: string,
    tableId: string,
    waiterMemberId: string,
    assignedById: string | null,
  ) {
    const table = this.tables.find(
      (t) => t.id === tableId && t.restaurantId === restaurantId,
    );
    if (!table) throw new ApiError(404, 'TABLE_NOT_FOUND', 'Table not found');
    const waiter = waiterMemberId
      ? this.staff.find(
          (s) =>
            s.id === waiterMemberId &&
            s.restaurantId === restaurantId &&
            s.roleCode === 'waiter',
        )
      : null;

    if (waiterMemberId && !waiter) {
      throw new ApiError(404, 'WAITER_NOT_FOUND', 'Target waiter not found');
    }

    const existing = this.waiterAssignments.find(
      (a) => a.tableId === tableId && a.isPrimary,
    );
    if (existing) {
      existing.waiterMemberId = waiterMemberId;
      existing.isActive = Boolean(waiterMemberId);
    } else if (waiterMemberId) {
      this.waiterAssignments.push({
        id: crypto.randomUUID(),
        restaurantId,
        tableId,
        waiterMemberId,
        shiftLabel: 'General shift',
        isPrimary: true,
        isActive: true,
      });
    }

    for (const member of this.staff) {
      if (member.restaurantId !== restaurantId || member.roleCode !== 'waiter') continue;
      member.assignedTableIds = member.assignedTableIds.filter((id) => id !== tableId);
      if (member.id === waiterMemberId) {
        member.assignedTableIds.push(tableId);
      }
    }

    for (const req of this.serviceRequests) {
      if (req.tableId === tableId && req.status !== 'completed') {
        req.assignedWaiterId = waiter?.id ?? null;
        req.assignedWaiterName = waiter?.fullName ?? null;
      }
    }

    this.pushAudit(
      restaurantId,
      assignedById ?? 'Manager',
      'manager',
      'waiter.assigned',
      'table',
      tableId,
      { waiterMemberId },
    );
  }

  async upsertMenuItem(
    restaurantId: string,
    input: Partial<Omit<MenuItem, 'id' | 'restaurantId'>> & { id?: string },
  ) {
    if (input.id) {
      const existing = this.menuItems.find(
        (m) => m.id === input.id && m.restaurantId === restaurantId,
      );
      if (!existing) throw new ApiError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
      Object.assign(existing, input);
      return clone(existing);
    }

    const created: MenuItem = {
      id: crypto.randomUUID(),
      restaurantId,
      categoryId: input.categoryId ?? this.categories[0]!.id,
      name: input.name ?? 'New Dish',
      description: input.description ?? '',
      price: input.price ?? 0,
      imageUrl: input.imageUrl ?? '/images/menu/paneer-tikka.jpg',
      dietaryType: input.dietaryType ?? 'veg',
      courseType: input.courseType ?? 'main_course',
      prepTimeMinutes: input.prepTimeMinutes ?? 15,
      isAvailable: input.isAvailable ?? true,
      isFeatured: input.isFeatured ?? false,
      isPopular: input.isPopular ?? false,
      sortOrder: this.menuItems.length + 1,
      tags: input.tags ?? [],
    };
    this.menuItems.push(created);
    return clone(created);
  }

  async deleteMenuItem(restaurantId: string, itemId: string) {
    const idx = this.menuItems.findIndex(
      (m) => m.id === itemId && m.restaurantId === restaurantId,
    );
    if (idx === -1) throw new ApiError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
    this.menuItems.splice(idx, 1);
  }

  async upsertMenuCategory(
    restaurantId: string,
    input: { id?: string; name?: string; defaultCourse?: CourseType; isActive?: boolean },
  ) {
    if (input.id) {
      const cat = this.categories.find(
        (c) => c.id === input.id && c.restaurantId === restaurantId,
      );
      if (!cat) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
      if (input.name !== undefined) cat.name = input.name;
      if (input.defaultCourse !== undefined) cat.defaultCourse = input.defaultCourse;
      if (input.isActive !== undefined) cat.isActive = input.isActive;
      return clone(cat);
    }
    const name = input.name?.trim() ?? 'New Section';
    const created: MenuCategory = {
      id: crypto.randomUUID(),
      restaurantId,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      defaultCourse: input.defaultCourse ?? 'main_course',
      sortOrder: this.categories.length + 1,
      isActive: true,
    };
    this.categories.push(created);
    return clone(created);
  }

  async getAnalytics(restaurantId: string): Promise<AnalyticsSnapshot> {
    const restaurant = this.restaurants.find((r) => r.id === restaurantId);
    return {
      ...clone(DEMO_ANALYTICS),
      isDemo: restaurant?.isDemo ?? true,
    };
  }

  async generateSessionBill(input: {
    restaurantId: string;
    tableSessionId: string;
    discountAmount?: number;
    discountReason?: string;
    actorName: string;
    actorRole: string;
  }) {
    const restaurant = this.restaurants.find((r) => r.id === input.restaurantId);
    const session = this.tableSessions.find(
      (s) => s.id === input.tableSessionId && s.restaurantId === input.restaurantId,
    );
    if (!restaurant || !session) {
      throw new ApiError(404, 'SESSION_NOT_FOUND', 'Table session not found');
    }

    const sessionOrders = this.orders.filter(
      (o) => o.tableSessionId === session.id && o.status !== 'cancelled',
    );
    const subtotal = roundMoney(sessionOrders.reduce((s, o) => s + o.subtotal, 0));

    let bill = this.bills.find((b) => b.tableSessionId === session.id);
    const discountAmount = input.discountAmount ?? bill?.discountAmount ?? 0;
    const breakdown = calculateTaxBreakdown(
      subtotal,
      restaurant.taxRatePercent,
      restaurant.serviceChargePercent,
      discountAmount,
    );

    if (!bill) {
      bill = {
        id: crypto.randomUUID(),
        restaurantId: restaurant.id,
        tableSessionId: session.id,
        billNumber: `INV-2026-${1000 + this.bills.length + 1}`,
        subtotal: breakdown.subtotal,
        taxAmount: breakdown.taxAmount,
        serviceChargeAmount: breakdown.serviceChargeAmount,
        discountAmount: breakdown.discountAmount,
        discountReason: input.discountReason?.trim() || null,
        finalAmount: breakdown.finalAmount,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      this.bills.push(bill);
    } else {
      bill.subtotal = breakdown.subtotal;
      bill.taxAmount = breakdown.taxAmount;
      bill.serviceChargeAmount = breakdown.serviceChargeAmount;
      bill.discountAmount = breakdown.discountAmount;
      if (input.discountReason !== undefined) {
        bill.discountReason = input.discountReason.trim() || null;
      }
      bill.finalAmount = breakdown.finalAmount;
    }

    if (input.discountAmount && input.discountAmount > 0) {
      this.pushAudit(
        restaurant.id,
        input.actorName,
        input.actorRole,
        'discount.applied',
        'bill',
        bill.id,
        { discountAmount: bill.discountAmount, reason: bill.discountReason },
      );
    }

    const billPayments = this.payments.filter((p) => p.billId === bill!.id);
    return { bill: clone(bill), payments: clone(billPayments) };
  }

  async verifyManualPayment(input: {
    restaurantId: string;
    billId: string;
    method: PaymentMethod;
    amount: number;
    providerReference?: string;
    verifiedByMemberId: string | null;
    verifiedByName: string;
  }) {
    const bill = this.bills.find(
      (b) => b.id === input.billId && b.restaurantId === input.restaurantId,
    );
    if (!bill) throw new ApiError(404, 'BILL_NOT_FOUND', 'Bill not found');
    if (input.method === 'online_gateway') {
      throw new ApiError(
        400,
        'USE_WEBHOOK_FOR_ONLINE',
        'Online gateway payments require verified payment gateway webhook confirmation',
      );
    }

    const payment: Payment = {
      id: crypto.randomUUID(),
      restaurantId: input.restaurantId,
      billId: bill.id,
      tableSessionId: bill.tableSessionId,
      method: input.method,
      amount: roundMoney(input.amount),
      status: 'verified',
      provider: 'manual_pos',
      providerReference: input.providerReference?.trim() || null,
      verifiedByName: input.verifiedByName,
      verifiedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    this.payments.unshift(payment);

    const totalVerified = roundMoney(
      this.payments
        .filter((p) => p.billId === bill.id && p.status === 'verified')
        .reduce((s, p) => s + p.amount, 0),
    );
    bill.status = totalVerified >= bill.finalAmount ? 'paid' : 'partially_paid';

    this.pushAudit(
      input.restaurantId,
      input.verifiedByName,
      'staff',
      'payment.verified',
      'payment',
      payment.id,
      { billId: bill.id, method: input.method, amount: payment.amount },
    );

    return { bill: clone(bill), payment: clone(payment) };
  }

  async initiateCustomerPayment(input: {
    restaurantId: string;
    tableSessionId: string;
    method: PaymentMethod;
  }) {
    const { bill } = await this.generateSessionBill({
      restaurantId: input.restaurantId,
      tableSessionId: input.tableSessionId,
      actorName: 'Guest',
      actorRole: 'guest',
    });

    const payment: Payment = {
      id: crypto.randomUUID(),
      restaurantId: input.restaurantId,
      billId: bill.id,
      tableSessionId: input.tableSessionId,
      method: input.method,
      amount: bill.finalAmount,
      status: 'pending_verification',
      provider: input.method === 'online_gateway' ? 'online_gateway' : 'table_request',
      providerReference: null,
      verifiedByName: null,
      verifiedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.payments.unshift(payment);

    const targetBill = this.bills.find((b) => b.id === bill.id)!;
    if (targetBill.status === 'open') {
      targetBill.status = 'pending_payment';
    }
    return { bill: clone(targetBill), payment: clone(payment) };
  }

  async closeTableSession(input: {
    restaurantId: string;
    tableId: string;
    closedByMemberId: string | null;
    actorName: string;
  }) {
    const table = this.tables.find(
      (t) => t.id === input.tableId && t.restaurantId === input.restaurantId,
    );
    if (!table) throw new ApiError(404, 'TABLE_NOT_FOUND', 'Table not found');

    const session = this.tableSessions.find(
      (s) => s.tableId === table.id && (s.status === 'active' || s.status === 'billing'),
    );
    if (!session) {
      table.status = 'available';
      return { table: clone(table), closedSessionId: null };
    }

    const activeOrders = this.orders.filter(
      (o) => o.tableSessionId === session.id && o.status !== 'cancelled',
    );
    const bill = this.bills.find((b) => b.tableSessionId === session.id);

    if (activeOrders.length > 0 && (!bill || bill.status !== 'paid')) {
      throw new ApiError(
        409,
        'UNPAID_BILL',
        'Cannot close table session while bill remains unpaid',
      );
    }

    session.status = 'closed';
    session.closedAt = new Date().toISOString();
    table.status = 'available';

    this.pushAudit(
      input.restaurantId,
      input.actorName,
      'manager',
      'table_session.closed',
      'table_session',
      session.id,
      { tableNumber: table.tableNumber },
    );

    return { table: clone(table), closedSessionId: session.id };
  }

  async authenticateAndIngestHardwareEvent(input: {
    deviceUid: string;
    deviceApiKey: string;
    idempotencyKey: string;
    buttonKey: string;
    requestType?: ServiceRequestType;
    quantity?: number;
  }) {
    const device = this.devices.find((d) => d.deviceUid === input.deviceUid && d.isActive);
    if (!device || device.apiKeyHash !== sha256Hex(input.deviceApiKey)) {
      throw new ApiError(401, 'INVALID_DEVICE', 'Hardware device credentials invalid');
    }
    device.lastHeartbeatAt = new Date().toISOString();
    const mappedType = input.requestType ?? device.buttonMapping[input.buttonKey] ?? 'call_waiter';
    const session = this.tableSessions.find(
      (s) => s.tableId === device.tableId && (s.status === 'active' || s.status === 'billing'),
    );

    return this.createServiceRequest({
      restaurantId: device.restaurantId,
      tableId: device.tableId,
      tableSessionId: session?.id ?? null,
      requestType: mappedType,
      quantity: input.quantity,
      notes: `Physical button ${input.buttonKey} (${device.deviceUid})`,
      source: 'hardware_button',
      idempotencyKey: input.idempotencyKey,
      hardwareDeviceId: device.id,
    });
  }

  async updateRestaurantSettings(restaurantId: string, patch: Partial<Restaurant>) {
    const restaurant = this.restaurants.find((r) => r.id === restaurantId);
    if (!restaurant) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    Object.assign(restaurant, patch);
    return clone(restaurant);
  }

  async upsertTable(
    restaurantId: string,
    input: { tableNumber: string; label: string; zone: string; capacity: number },
  ) {
    const existing = this.tables.find(
      (t) => t.restaurantId === restaurantId && t.tableNumber === input.tableNumber,
    );
    if (existing) {
      Object.assign(existing, input);
      return clone(existing);
    }
    const created: RestaurantTable = {
      id: crypto.randomUUID(),
      restaurantId,
      tableNumber: input.tableNumber,
      label: input.label,
      zone: input.zone,
      capacity: input.capacity,
      qrToken: `vsc-qr-table-${input.tableNumber}-v1-${crypto.randomBytes(3).toString('hex')}`,
      qrVersion: 1,
      status: 'available',
      posX: this.tables.length % 4,
      posY: Math.floor(this.tables.length / 4),
    };
    this.tables.push(created);
    return clone(created);
  }

  async rotateTableQr(restaurantId: string, tableId: string, actorName: string) {
    const table = this.tables.find(
      (t) => t.id === tableId && t.restaurantId === restaurantId,
    );
    if (!table) throw new ApiError(404, 'TABLE_NOT_FOUND', 'Table not found');
    table.qrVersion += 1;
    table.qrToken = `vsc-qr-table-${table.tableNumber}-v${table.qrVersion}-${crypto.randomBytes(4).toString('hex')}`;
    this.pushAudit(restaurantId, actorName, 'admin', 'qr.rotated', 'table', table.id, {
      qrVersion: table.qrVersion,
    });
    return clone(table);
  }

  async listDevices(restaurantId: string) {
    return clone(this.devices.filter((d) => d.restaurantId === restaurantId));
  }

  async listAuditLogs(restaurantId: string) {
    return clone(this.auditLogs.filter((a) => a.restaurantId === restaurantId));
  }

  async listSuperAdminOverview() {
    return {
      restaurants: clone(this.restaurants),
      plans: clone(this.plans),
    };
  }

  async toggleRestaurantStatus(restaurantId: string) {
    const restaurant = this.restaurants.find((r) => r.id === restaurantId);
    if (!restaurant) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    restaurant.status = restaurant.status === 'active' ? 'suspended' : 'active';
    return clone(restaurant);
  }
}
