import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  calculateTaxBreakdown,
  COURSE_PRIORITY,
  DEMO_ANALYTICS,
  DEMO_AUDIT_LOGS,
  DEMO_BILLS,
  DEMO_CATEGORIES,
  DEMO_DEVICES,
  DEMO_GUEST_SESSIONS,
  DEMO_MENU_ITEMS,
  DEMO_ORDERS,
  DEMO_PAYMENTS,
  DEMO_PLANS,
  DEMO_HOTEL,
  DEMO_HOTELS,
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
import { useToast } from '../components/ui/Toast';
import { playKitchenChime } from '../lib/audioAlert';

export interface CartEntry {
  menuItem: MenuItem;
  quantity: number;
  instructions: string;
}

interface DemoPreviewContextValue {
  isDemoMode: true;
  restaurants: Restaurant[];
  activeRestaurant: Restaurant;
  plans: SubscriptionPlan[];
  tables: RestaurantTable[];
  tableSessions: TableSession[];
  guestSessions: GuestSession[];
  activeTableId: string;
  activeGuestSessionId: string;
  setActiveTableId: (tableId: string) => void;
  setActiveGuestSessionId: (guestId: string) => void;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  orders: Order[];
  staff: StaffMember[];
  waiterAssignments: WaiterAssignment[];
  serviceRequests: ServiceRequest[];
  devices: TableDevice[];
  bills: Bill[];
  payments: Payment[];
  auditLogs: AuditLog[];
  analytics: AnalyticsSnapshot;
  cart: CartEntry[];
  kdsSoundEnabled: boolean;
  setKdsSoundEnabled: (v: boolean) => void;
  activeWaiterId: string;
  setActiveWaiterId: (id: string) => void;
  addToCart: (item: MenuItem) => void;
  updateCartQuantity: (menuItemId: string, delta: number) => void;
  updateCartInstructions: (menuItemId: string, instructions: string) => void;
  clearCart: () => void;
  placeDemoOrder: (specialNotes?: string) => Order | null;
  releaseCourse: (orderId: string, courseType: CourseType, byType: 'customer' | 'chef') => void;
  acceptOrder: (orderId: string) => void;
  updateCourseStatus: (orderId: string, courseId: string, status: CourseStatus) => void;
  updateOrderItemStatus: (
    orderId: string,
    courseId: string,
    itemId: string,
    status: OrderItemStatus,
  ) => void;
  createServiceRequest: (params: {
    tableId: string;
    requestType: ServiceRequestType;
    quantity?: number;
    notes?: string;
    source: ServiceRequestSource;
  }) => void;
  updateServiceRequestStatus: (requestId: string, status: ServiceRequestStatus) => void;
  toggleWaiterOnline: (staffId: string) => void;
  assignWaiterToTable: (tableId: string, waiterId: string) => void;
  toggleMenuItemAvailability: (itemId: string) => void;
  addMenuItemPreview: (input: Omit<MenuItem, 'id' | 'restaurantId' | 'sortOrder'>) => void;
  updateMenuItemPrice: (itemId: string, price: number, prepTimeMinutes: number) => void;
  updateMenuItem: (itemId: string, patch: Partial<Omit<MenuItem, 'id' | 'restaurantId'>>) => void;
  deleteMenuItem: (itemId: string) => void;
  addMenuCategory: (input: { name: string; defaultCourse: CourseType }) => void;
  updateMenuCategory: (
    categoryId: string,
    patch: Partial<Pick<MenuCategory, 'name' | 'defaultCourse' | 'isActive'>>,
  ) => void;
  submitWaiterOrder: (input: {
    tableId: string;
    items: Array<{ menuItemId: string; quantity: number; instructions?: string }>;
    notes?: string;
  }) => Order | null;
  adjustOrderItemQuantity: (orderId: string, itemId: string, delta: number) => void;
  cancelOrder: (orderId: string, reason: string) => void;
  rotateTableQrPreview: (tableId: string) => void;
  updateRestaurantSettingsPreview: (patch: Partial<Restaurant>) => void;
  addTablePreview: (input: { tableNumber: string; label: string; zone: string; capacity: number }) => void;
  inviteStaffPreview: (input: { fullName: string; email: string; phone?: string; roleCode: RoleCode }) => void;
  recordDemoPaymentPreview: (billId: string, method: PaymentMethod, reference?: string) => void;
  applyDemoDiscountPreview: (billId: string, discountAmount: number, reason: string) => void;
  closeTableSessionPreview: (tableId: string) => void;
  toggleRestaurantStatusPreview: (restaurantId: string) => void;
  addHotelPreview: (hotelName: string, planId: string) => void;
}

const DemoPreviewContext = createContext<DemoPreviewContextValue | null>(null);

export function DemoPreviewProvider({ children }: { children: React.ReactNode }) {
  const { pushToast } = useToast();

  const [restaurants, setRestaurants] = useState<Restaurant[]>(DEMO_HOTELS);
  const [plans] = useState<SubscriptionPlan[]>(DEMO_PLANS);
  const [tables, setTables] = useState<RestaurantTable[]>(DEMO_TABLES);
  const [tableSessions, setTableSessions] = useState<TableSession[]>(DEMO_TABLE_SESSIONS);
  const [guestSessions, setGuestSessions] = useState<GuestSession[]>(DEMO_GUEST_SESSIONS);
  const [activeTableId, setActiveTableId] = useState<string>(DEMO_TABLES[4]!.id); // Table 05
  const [activeGuestSessionId, setActiveGuestSessionId] = useState<string>(DEMO_GUEST_SESSIONS[0]!.id);

  const [categories, setCategories] = useState<MenuCategory[]>(DEMO_CATEGORIES);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEMO_MENU_ITEMS);
  const [orders, setOrders] = useState<Order[]>(DEMO_ORDERS);
  const [staff, setStaff] = useState<StaffMember[]>(DEMO_STAFF);
  const [waiterAssignments, setWaiterAssignments] = useState<WaiterAssignment[]>(DEMO_WAITER_ASSIGNMENTS);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>(DEMO_SERVICE_REQUESTS);
  const [devices] = useState<TableDevice[]>(DEMO_DEVICES);
  const [bills, setBills] = useState<Bill[]>(DEMO_BILLS);
  const [payments, setPayments] = useState<Payment[]>(DEMO_PAYMENTS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO_AUDIT_LOGS);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [kdsSoundEnabled, setKdsSoundEnabled] = useState<boolean>(true);
  const [activeWaiterId, setActiveWaiterId] = useState<string>(DEMO_STAFF[3]!.id);

  const activeRestaurant = restaurants[0]!;

  const appendAudit = useCallback(
    (actorName: string, actorRole: string, action: string, entityType: string, entityId: string, metadata: Record<string, unknown> = {}) => {
      setAuditLogs((prev) => [
        {
          id: crypto.randomUUID(),
          restaurantId: activeRestaurant.id,
          actorName,
          actorRole,
          action,
          entityType,
          entityId,
          metadata,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [activeRestaurant.id],
  );

  const addToCart = useCallback((item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((e) => e.menuItem.id === item.id);
      if (existing) {
        return prev.map((e) =>
          e.menuItem.id === item.id ? { ...e, quantity: e.quantity + 1 } : e,
        );
      }
      return [...prev, { menuItem: item, quantity: 1, instructions: '' }];
    });
  }, []);

  const updateCartQuantity = useCallback((menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) =>
          e.menuItem.id === menuItemId ? { ...e, quantity: e.quantity + delta } : e,
        )
        .filter((e) => e.quantity > 0),
    );
  }, []);

  const updateCartInstructions = useCallback((menuItemId: string, instructions: string) => {
    setCart((prev) =>
      prev.map((e) => (e.menuItem.id === menuItemId ? { ...e, instructions } : e)),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const buildOrderFromEntries = useCallback(
    (params: {
      table: RestaurantTable;
      sessionId: string;
      guestSessionId: string | null;
      guestName: string;
      entries: CartEntry[];
      notes?: string;
      placedByRole: 'guest' | 'waiter';
    }): Order => {
      const { table, sessionId, guestSessionId, guestName, entries, notes, placedByRole } = params;
      const orderId = crypto.randomUUID();
      const orderNumber = `ORD-${1045 + orders.length}`;

      const byCourse = new Map<CourseType, CartEntry[]>();
      for (const entry of entries) {
        const list = byCourse.get(entry.menuItem.courseType) ?? [];
        list.push(entry);
        byCourse.set(entry.menuItem.courseType, list);
      }
      const presentCourses = Array.from(byCourse.keys());
      const activeBacklog = orders.filter((o) =>
        ['received', 'accepted', 'preparing'].includes(o.status),
      ).length;

      const courses: OrderCourse[] = presentCourses.map((courseType) => {
        const courseEntries = byCourse.get(courseType)!;
        const courseId = crypto.randomUUID();
        const initial = getInitialCourseState(courseType, presentCourses);
        const estMins = estimatePrepMinutes({
          itemPrepMinutes: courseEntries.map((e) => e.menuItem.prepTimeMinutes),
          activeKitchenBacklogCount: activeBacklog,
          coursePriorityRank: COURSE_PRIORITY[courseType],
        });
        return {
          id: courseId,
          restaurantId: activeRestaurant.id,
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
            restaurantId: activeRestaurant.id,
            orderId,
            orderCourseId: courseId,
            menuItemId: e.menuItem.id,
            itemNameSnapshot: e.menuItem.name,
            unitPriceSnapshot: e.menuItem.price,
            dietaryTypeSnapshot: e.menuItem.dietaryType,
            prepTimeSnapshot: e.menuItem.prepTimeMinutes,
            quantity: e.quantity,
            specialInstructions: e.instructions.trim() || null,
            status: 'pending',
          })),
        };
      });

      const subtotal = roundMoney(
        entries.reduce((sum, e) => sum + e.menuItem.price * e.quantity, 0),
      );
      const breakdown = calculateTaxBreakdown(
        subtotal,
        activeRestaurant.taxRatePercent,
        activeRestaurant.serviceChargePercent,
      );
      const maxEta = Math.max(...courses.map((c) => c.estimatedPrepMinutes));

      return {
        id: orderId,
        restaurantId: activeRestaurant.id,
        tableId: table.id,
        tableNumber: table.tableNumber,
        tableSessionId: sessionId,
        guestSessionId,
        guestDisplayName: guestName,
        orderNumber,
        status: 'received',
        subtotal: breakdown.subtotal,
        taxAmount: breakdown.taxAmount,
        totalAmount: breakdown.finalAmount,
        estimatedPrepMinutes: maxEta,
        estimatedReadyAt: new Date(Date.now() + maxEta * 60_000).toISOString(),
        specialNotes: notes?.trim() || null,
        createdAt: new Date().toISOString(),
        acceptedAt: null,
        readyAt: null,
        servedAt: null,
        courses,
        placedByRole,
      };
    },
    [
      activeRestaurant.id,
      activeRestaurant.serviceChargePercent,
      activeRestaurant.taxRatePercent,
      orders,
    ],
  );

  const ensureActiveSession = useCallback(
    (table: RestaurantTable): TableSession => {
      const existing = tableSessions.find(
        (s) => s.tableId === table.id && (s.status === 'active' || s.status === 'billing'),
      );
      if (existing) return existing;

      const newSession: TableSession = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        tableId: table.id,
        sessionCode: `SESS-T${table.tableNumber}-${Math.floor(100 + Math.random() * 899)}`,
        status: 'active',
        openedAt: new Date().toISOString(),
        closedAt: null,
        guestCount: 1,
        notes: null,
      };
      setTableSessions((prev) => [...prev, newSession]);
      setTables((prev) =>
        prev.map((t) => (t.id === table.id ? { ...t, status: 'occupied' } : t)),
      );
      return newSession;
    },
    [activeRestaurant.id, tableSessions],
  );

  const placeDemoOrder = useCallback(
    (specialNotes?: string): Order | null => {
      if (cart.length === 0) return null;
      const table = tables.find((t) => t.id === activeTableId) ?? tables[4]!;
      const session = ensureActiveSession(table);
      const guest = guestSessions.find((g) => g.id === activeGuestSessionId);
      const guestName = guest?.displayName ?? `Table ${table.tableNumber} Guest`;

      const createdOrder = buildOrderFromEntries({
        table,
        sessionId: session.id,
        guestSessionId: activeGuestSessionId,
        guestName,
        entries: cart,
        notes: specialNotes,
        placedByRole: 'guest',
      });

      setOrders((prev) => [createdOrder, ...prev]);
      setCart([]);

      if (kdsSoundEnabled) playKitchenChime('order');
      pushToast({
        tone: 'demo',
        title: `Order ${createdOrder.orderNumber} placed for Table ${table.tableNumber}`,
        description: 'Added to interactive UI Preview state (backend persistence connects in Phase 3–4).',
      });
      return createdOrder;
    },
    [
      activeGuestSessionId,
      activeTableId,
      buildOrderFromEntries,
      cart,
      ensureActiveSession,
      guestSessions,
      kdsSoundEnabled,
      pushToast,
      tables,
    ],
  );

  const submitWaiterOrder = useCallback(
    (input: {
      tableId: string;
      items: Array<{ menuItemId: string; quantity: number; instructions?: string }>;
      notes?: string;
    }): Order | null => {
      const table = tables.find((t) => t.id === input.tableId);
      if (!table) return null;

      const entries: CartEntry[] = [];
      for (const line of input.items) {
        const menuItem = menuItems.find((m) => m.id === line.menuItemId);
        if (!menuItem || line.quantity <= 0) continue;
        entries.push({
          menuItem,
          quantity: line.quantity,
          instructions: line.instructions ?? '',
        });
      }
      if (entries.length === 0) return null;

      const session = ensureActiveSession(table);
      const waiter = staff.find((s) => s.id === activeWaiterId);
      const createdOrder = buildOrderFromEntries({
        table,
        sessionId: session.id,
        guestSessionId: null,
        guestName: `Walk-in at ${table.label} · taken by ${waiter?.fullName ?? 'waiter'}`,
        entries,
        notes: input.notes,
        placedByRole: 'waiter',
      });

      setOrders((prev) => [createdOrder, ...prev]);
      if (kdsSoundEnabled) playKitchenChime('order');
      appendAudit(
        waiter?.fullName ?? 'Waiter',
        'waiter',
        'order.taken_by_waiter_preview',
        'order',
        createdOrder.id,
        { tableId: table.id, lines: entries.length },
      );
      pushToast({
        tone: 'demo',
        title: `Order ${createdOrder.orderNumber} sent to kitchen`,
        description: `${table.label} · taken by ${waiter?.fullName ?? 'waiter'}`,
      });
      return createdOrder;
    },
    [
      activeWaiterId,
      appendAudit,
      buildOrderFromEntries,
      ensureActiveSession,
      kdsSoundEnabled,
      menuItems,
      pushToast,
      staff,
      tables,
    ],
  );

  const recalcOrderTotals = useCallback(
    (order: Order): Order => {
      const subtotal = roundMoney(
        order.courses
          .flatMap((course) => course.items)
          .reduce((sum, item) => sum + item.unitPriceSnapshot * item.quantity, 0),
      );
      const breakdown = calculateTaxBreakdown(
        subtotal,
        activeRestaurant.taxRatePercent,
        activeRestaurant.serviceChargePercent,
      );
      return {
        ...order,
        subtotal: breakdown.subtotal,
        taxAmount: breakdown.taxAmount,
        totalAmount: breakdown.finalAmount,
        estimatedPrepMinutes: Math.max(0, ...order.courses.map((c) => c.estimatedPrepMinutes)),
      };
    },
    [activeRestaurant.serviceChargePercent, activeRestaurant.taxRatePercent],
  );

  const adjustOrderItemQuantity = useCallback(
    (orderId: string, itemId: string, delta: number) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId || order.status === 'cancelled') return order;
          let changed = false;
          const nextCourses = order.courses
            .map((course) => ({
              ...course,
              items: course.items
                .map((item) => {
                  if (item.id !== itemId) return item;
                  changed = true;
                  return { ...item, quantity: Math.max(0, item.quantity + delta) };
                })
                .filter((item) => item.quantity > 0),
            }))
            .filter((course) => course.items.length > 0);

          if (!changed || nextCourses.length === 0) return order;
          return recalcOrderTotals({ ...order, courses: nextCourses });
        }),
      );
    },
    [recalcOrderTotals],
  );

  const cancelOrder = useCallback(
    (orderId: string, reason: string) => {
      const trimmedReason = reason.trim() || 'Cancelled by staff';
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId && order.status !== 'cancelled'
            ? {
                ...order,
                status: 'cancelled',
                cancelledAt: new Date().toISOString(),
                cancellationReason: trimmedReason,
              }
            : order,
        ),
      );
      appendAudit('Waiter', 'waiter', 'order.cancelled_preview', 'order', orderId, {
        reason: trimmedReason,
      });
      pushToast({
        tone: 'warning',
        title: 'Order cancelled',
        description: `${trimmedReason} · removed from kitchen queue and table bill.`,
      });
    },
    [appendAudit, pushToast],
  );

  const releaseCourse = useCallback(
    (orderId: string, courseType: CourseType, byType: 'customer' | 'chef') => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const nextCourses = order.courses.map((course) => {
            if (course.courseType !== courseType || course.status !== 'held') return course;
            return {
              ...course,
              status: 'released' as CourseStatus,
              releaseMode: byType === 'customer' ? ('customer_requested' as const) : ('manual_chef' as const),
              releasedAt: new Date().toISOString(),
              releasedByType: byType,
              estimatedReadyAt: new Date(Date.now() + course.estimatedPrepMinutes * 60_000).toISOString(),
            };
          });
          return { ...order, courses: nextCourses };
        }),
      );
      pushToast({
        tone: 'demo',
        title: `${courseType.replace('_', ' ')} released to kitchen`,
        description: `Released by ${byType} in UI Preview.`,
      });
    },
    [pushToast],
  );

  const acceptOrder = useCallback(
    (orderId: string) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const nextCourses = order.courses.map((c) =>
            c.status === 'pending' ? { ...c, releasedAt: c.releasedAt ?? new Date().toISOString() } : c,
          );
          return {
            ...order,
            status: 'accepted',
            acceptedAt: new Date().toISOString(),
            courses: nextCourses,
          };
        }),
      );
      pushToast({
        tone: 'demo',
        title: 'Order accepted by Kitchen',
        description: 'Priority starters active in KDS UI Preview.',
      });
    },
    [pushToast],
  );

  const updateCourseStatus = useCallback(
    (orderId: string, courseId: string, status: CourseStatus) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const nextCourses = order.courses.map((course) => {
            if (course.id !== courseId) return course;
            const nowIso = new Date().toISOString();
            const itemStatus: OrderItemStatus =
              status === 'preparing'
                ? 'preparing'
                : status === 'ready'
                  ? 'ready'
                  : status === 'served'
                    ? 'served'
                    : 'pending';
            return {
              ...course,
              status,
              startedAt: status === 'preparing' ? course.startedAt ?? nowIso : course.startedAt,
              readyAt: status === 'ready' ? nowIso : course.readyAt,
              servedAt: status === 'served' ? nowIso : course.servedAt,
              items: course.items.map((item) => ({ ...item, status: itemStatus })),
            };
          });
          const nextOrderStatus = deriveOrderStatusFromCourses(nextCourses, true);
          return {
            ...order,
            status: nextOrderStatus,
            acceptedAt: order.acceptedAt ?? new Date().toISOString(),
            readyAt: nextOrderStatus === 'ready' ? new Date().toISOString() : order.readyAt,
            servedAt: nextOrderStatus === 'served' ? new Date().toISOString() : order.servedAt,
            courses: nextCourses,
          };
        }),
      );
      pushToast({
        tone: 'demo',
        title: `Course updated to ${status.replace('_', ' ')}`,
        description: 'Synchronized across KDS, Manager & Customer preview views.',
      });
    },
    [pushToast],
  );

  const updateOrderItemStatus = useCallback(
    (orderId: string, courseId: string, itemId: string, status: OrderItemStatus) => {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const nextCourses = order.courses.map((course) => {
            if (course.id !== courseId) return course;
            const nextItems = course.items.map((item) =>
              item.id === itemId ? { ...item, status } : item,
            );
            const allReady = nextItems.every(
              (item) => item.status === 'ready' || item.status === 'served',
            );
            return {
              ...course,
              status: allReady && course.status !== 'served' ? ('ready' as CourseStatus) : course.status,
              readyAt: allReady ? course.readyAt ?? new Date().toISOString() : course.readyAt,
              items: nextItems,
            };
          });
          return {
            ...order,
            status: deriveOrderStatusFromCourses(nextCourses, Boolean(order.acceptedAt)),
            courses: nextCourses,
          };
        }),
      );
    },
    [],
  );

  const createServiceRequest = useCallback(
    (params: {
      tableId: string;
      requestType: ServiceRequestType;
      quantity?: number;
      notes?: string;
      source: ServiceRequestSource;
    }) => {
      const table = tables.find((t) => t.id === params.tableId);
      if (!table) return;
      const assignment = waiterAssignments.find(
        (w) => w.tableId === table.id && w.isPrimary && w.isActive,
      );
      const assignedWaiter = staff.find((s) => s.id === assignment?.waiterMemberId);
      const activeSession = tableSessions.find(
        (s) => s.tableId === table.id && (s.status === 'active' || s.status === 'billing'),
      );

      const newReq: ServiceRequest = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        tableId: table.id,
        tableNumber: table.tableNumber,
        tableSessionId: activeSession?.id ?? null,
        guestSessionId: params.source === 'customer_app' ? activeGuestSessionId : null,
        requestType: params.requestType,
        quantity: params.quantity ?? null,
        notes: params.notes?.trim() || null,
        source: params.source,
        isSimulated: params.source === 'hardware_simulation',
        assignedWaiterId: assignedWaiter?.id ?? null,
        assignedWaiterName: assignedWaiter?.fullName ?? 'Unassigned',
        status: 'new',
        createdAt: new Date().toISOString(),
        acceptedAt: null,
        inProgressAt: null,
        completedAt: null,
      };

      setServiceRequests((prev) => [newReq, ...prev]);
      if (kdsSoundEnabled) playKitchenChime('service');
      pushToast({
        tone: 'demo',
        title: `${params.source === 'hardware_simulation' ? '[SIMULATED] ' : ''}Request sent for Table ${table.tableNumber}`,
        description: `Routed to ${assignedWaiter?.fullName ?? 'Unassigned'} (UI Preview).`,
      });
    },
    [
      activeGuestSessionId,
      activeRestaurant.id,
      kdsSoundEnabled,
      pushToast,
      staff,
      tableSessions,
      tables,
      waiterAssignments,
    ],
  );

  const updateServiceRequestStatus = useCallback(
    (requestId: string, status: ServiceRequestStatus) => {
      const nowIso = new Date().toISOString();
      setServiceRequests((prev) =>
        prev.map((r) => {
          if (r.id !== requestId) return r;
          return {
            ...r,
            status,
            acceptedAt: status === 'accepted' ? r.acceptedAt ?? nowIso : r.acceptedAt,
            inProgressAt: status === 'in_progress' ? r.inProgressAt ?? nowIso : r.inProgressAt,
            completedAt: status === 'completed' ? nowIso : r.completedAt,
          };
        }),
      );
      pushToast({
        tone: 'demo',
        title: `Service request marked ${status.replace('_', ' ')}`,
        description: 'Updated in Waiter PWA & Manager UI Preview.',
      });
    },
    [pushToast],
  );

  const toggleWaiterOnline = useCallback((staffId: string) => {
    setStaff((prev) =>
      prev.map((s) =>
        s.id === staffId ? { ...s, isOnline: !s.isOnline, lastSeenAt: new Date().toISOString() } : s,
      ),
    );
  }, []);

  const assignWaiterToTable = useCallback(
    (tableId: string, waiterId: string) => {
      const table = tables.find((t) => t.id === tableId);
      const waiter = staff.find((s) => s.id === waiterId) ?? null;

      setWaiterAssignments((prev) => {
        const existing = prev.find((a) => a.tableId === tableId && a.isPrimary);
        if (!existing) {
          if (!waiterId) return prev;
          const created: WaiterAssignment = {
            id: crypto.randomUUID(),
            restaurantId: activeRestaurant.id,
            tableId,
            waiterMemberId: waiterId,
            shiftLabel: 'General shift',
            isPrimary: true,
            isActive: true,
          };
          return [...prev, created];
        }
        return prev.map((a) =>
          a.id === existing.id
            ? { ...a, waiterMemberId: waiterId, isActive: Boolean(waiterId) }
            : a,
        );
      });

      setStaff((prev) =>
        prev.map((s) => {
          if (s.roleCode !== 'waiter') return s;
          const without = s.assignedTableIds.filter((id) => id !== tableId);
          return s.id === waiterId
            ? { ...s, assignedTableIds: [...without, tableId] }
            : { ...s, assignedTableIds: without };
        }),
      );

      // Open calls follow the table, so the new waiter is alerted immediately.
      setServiceRequests((prev) =>
        prev.map((r) =>
          r.tableId === tableId && r.status !== 'completed'
            ? {
                ...r,
                assignedWaiterId: waiterId || null,
                assignedWaiterName: waiter?.fullName ?? 'Unassigned',
              }
            : r,
        ),
      );

      appendAudit('Meera Nair', 'manager', 'waiter.table_assigned', 'table', tableId, {
        waiterId: waiterId || null,
        waiterName: waiter?.fullName ?? null,
      });
      pushToast({
        tone: waiter ? 'info' : 'warning',
        title: waiter
          ? `${table?.label ?? 'Table'} → ${waiter.fullName}`
          : `${table?.label ?? 'Table'} has no waiter`,
        description: waiter
          ? waiter.isOnline
            ? 'Guests who tap Call Waiter will alert this waiter only.'
            : `${waiter.fullName} is offline — the call waits in their list until they are back on duty.`
          : 'Calls from this table show as unassigned until you pick a waiter.',
      });
    },
    [activeRestaurant.id, appendAudit, pushToast, staff, tables],
  );

  const toggleMenuItemAvailability = useCallback(
    (itemId: string) => {
      setMenuItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, isAvailable: !item.isAvailable } : item)),
      );
      pushToast({
        tone: 'demo',
        title: 'Menu item availability toggled',
        description: 'Preview menu reflected immediately.',
      });
    },
    [pushToast],
  );

  const addMenuItemPreview = useCallback(
    (input: Omit<MenuItem, 'id' | 'restaurantId' | 'sortOrder'>) => {
      const next: MenuItem = {
        ...input,
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        sortOrder: menuItems.length + 1,
      };
      setMenuItems((prev) => [...prev, next]);
      pushToast({
        tone: 'demo',
        title: `${input.name} added to preview menu`,
        description: 'Backend database save connects in Phase 3–4.',
      });
    },
    [activeRestaurant.id, menuItems.length, pushToast],
  );

  const updateMenuItemPrice = useCallback(
    (itemId: string, price: number, prepTimeMinutes: number) => {
      setMenuItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, price, prepTimeMinutes } : item,
        ),
      );
      pushToast({
        tone: 'demo',
        title: 'Dish pricing & prep time updated',
        description: 'Updated in local UI Preview.',
      });
    },
    [pushToast],
  );

  const updateMenuItem = useCallback(
    (itemId: string, patch: Partial<Omit<MenuItem, 'id' | 'restaurantId'>>) => {
      setMenuItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const deleteMenuItem = useCallback(
    (itemId: string) => {
      const item = menuItems.find((m) => m.id === itemId);
      setMenuItems((prev) => prev.filter((m) => m.id !== itemId));
      pushToast({
        tone: 'demo',
        title: item ? `${item.name} removed from the menu` : 'Dish removed from the menu',
        description: 'Guests will no longer see this dish in the digital menu.',
      });
    },
    [menuItems, pushToast],
  );

  const addMenuCategory = useCallback(
    (input: { name: string; defaultCourse: CourseType }) => {
      const name = input.name.trim();
      if (!name) return;
      if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        pushToast({ tone: 'warning', title: `A category named “${name}” already exists` });
        return;
      }
      const category: MenuCategory = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        defaultCourse: input.defaultCourse,
        sortOrder: categories.length + 1,
        isActive: true,
      };
      setCategories((prev) => [...prev, category]);
      appendAudit('Manager', 'manager', 'menu_category.created_preview', 'menu_category', category.id, {
        name,
      });
      pushToast({ tone: 'demo', title: `Category “${name}” added` });
    },
    [activeRestaurant.id, appendAudit, categories, pushToast],
  );

  const updateMenuCategory = useCallback(
    (
      categoryId: string,
      patch: Partial<Pick<MenuCategory, 'name' | 'defaultCourse' | 'isActive'>>,
    ) => {
      setCategories((prev) =>
        prev.map((category) =>
          category.id === categoryId ? { ...category, ...patch } : category,
        ),
      );
    },
    [],
  );

  const rotateTableQrPreview = useCallback(
    (tableId: string) => {
      setTables((prev) =>
        prev.map((t) => {
          if (t.id !== tableId) return t;
          const nextVer = t.qrVersion + 1;
          return {
            ...t,
            qrVersion: nextVer,
            qrToken: `vsc-qr-table-${t.tableNumber}-v${nextVer}-${Math.random().toString(36).slice(2, 6)}`,
          };
        }),
      );
      appendAudit('Vikramaditya Rao', 'restaurant_admin', 'qr.rotated', 'table', tableId);
      pushToast({
        tone: 'demo',
        title: 'QR token rotated (UI Preview)',
        description: 'Live token invalidation requires Phase 3 backend.',
      });
    },
    [appendAudit, pushToast],
  );

  const updateRestaurantSettingsPreview = useCallback(
    (patch: Partial<Restaurant>) => {
      setRestaurants((prev) =>
        prev.map((r, idx) => (idx === 0 ? { ...r, ...patch } : r)),
      );
      pushToast({
        tone: 'demo',
        title: 'Restaurant settings updated in UI Preview',
        description: 'Connect Supabase in Phase 3 to persist across sessions.',
      });
    },
    [pushToast],
  );

  const addTablePreview = useCallback(
    (input: { tableNumber: string; label: string; zone: string; capacity: number }) => {
      const next: RestaurantTable = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        tableNumber: input.tableNumber,
        label: input.label,
        zone: input.zone,
        capacity: input.capacity,
        qrToken: `vsc-qr-table-${input.tableNumber}-v1`,
        qrVersion: 1,
        status: 'available',
        posX: tables.length % 4,
        posY: Math.floor(tables.length / 4),
      };
      setTables((prev) => [...prev, next]);
      pushToast({
        tone: 'demo',
        title: `${input.label} added (UI Preview)`,
      });
    },
    [activeRestaurant.id, pushToast, tables.length],
  );

  const inviteStaffPreview = useCallback(
    (input: { fullName: string; email: string; phone?: string; roleCode: RoleCode }) => {
      const member: StaffMember = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        profileId: crypto.randomUUID(),
        fullName: input.fullName,
        email: input.email,
        phone: input.phone ?? null,
        roleCode: input.roleCode,
        staffCode: `${input.roleCode.slice(0, 3).toUpperCase()}-${staff.length + 1}`,
        isActive: true,
        isOnline: false,
        lastSeenAt: new Date().toISOString(),
        assignedTableIds: [],
      };
      setStaff((prev) => [...prev, member]);
      appendAudit('Vikramaditya Rao', 'restaurant_admin', 'staff.invited_preview', 'staff', member.id, {
        roleCode: input.roleCode,
      });
      pushToast({
        tone: 'demo',
        title: `${input.fullName} added to staff directory (UI Preview)`,
        description: 'Actual Auth email invitations run via Phase 3 backend.',
      });
    },
    [activeRestaurant.id, appendAudit, pushToast, staff.length],
  );

  const recordDemoPaymentPreview = useCallback(
    (billId: string, method: PaymentMethod, reference?: string) => {
      const bill = bills.find((b) => b.id === billId);
      if (!bill) return;
      const payment: Payment = {
        id: crypto.randomUUID(),
        restaurantId: activeRestaurant.id,
        billId,
        tableSessionId: bill.tableSessionId,
        method,
        amount: bill.finalAmount,
        status: method === 'online_gateway' ? 'pending_verification' : 'verified',
        provider: method === 'online_gateway' ? 'gateway_preview' : 'manual_pos_preview',
        providerReference: reference?.trim() || 'DEMO-PREVIEW-ONLY',
        verifiedByName: method === 'online_gateway' ? null : 'Meera Nair (Preview)',
        verifiedAt: method === 'online_gateway' ? null : new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      setPayments((prev) => [payment, ...prev]);
      if (payment.status === 'verified') {
        setBills((prev) =>
          prev.map((b) => (b.id === billId ? { ...b, status: 'paid' } : b)),
        );
      }
      pushToast({
        tone: 'demo',
        title:
          payment.status === 'verified'
            ? 'Payment recorded in UI Preview only'
            : 'Online gateway awaiting real verification',
        description:
          'Phase 6 connects live verified settlement webhooks and server-side confirmation.',
      });
    },
    [activeRestaurant.id, bills, pushToast],
  );

  const applyDemoDiscountPreview = useCallback(
    (billId: string, discountAmount: number, reason: string) => {
      setBills((prev) =>
        prev.map((b) => {
          if (b.id !== billId) return b;
          const next = calculateTaxBreakdown(
            b.subtotal,
            activeRestaurant.taxRatePercent,
            activeRestaurant.serviceChargePercent,
            discountAmount,
          );
          return {
            ...b,
            discountAmount: next.discountAmount,
            discountReason: reason,
            taxAmount: next.taxAmount,
            serviceChargeAmount: next.serviceChargeAmount,
            finalAmount: next.finalAmount,
          };
        }),
      );
      appendAudit('Meera Nair', 'manager', 'discount.applied_preview', 'bill', billId, {
        discountAmount,
        reason,
      });
      pushToast({
        tone: 'demo',
        title: 'Discount recalculated in UI Preview',
      });
    },
    [activeRestaurant.serviceChargePercent, activeRestaurant.taxRatePercent, appendAudit, pushToast],
  );

  const closeTableSessionPreview = useCallback(
    (tableId: string) => {
      const session = tableSessions.find(
        (s) => s.tableId === tableId && (s.status === 'active' || s.status === 'billing'),
      );
      if (session) {
        setTableSessions((prev) =>
          prev.map((s) =>
            s.id === session.id
              ? { ...s, status: 'closed', closedAt: new Date().toISOString() }
              : s,
          ),
        );
      }
      setTables((prev) =>
        prev.map((t) => (t.id === tableId ? { ...t, status: 'available' } : t)),
      );
      pushToast({
        tone: 'demo',
        title: 'Table marked available in UI Preview',
      });
    },
    [pushToast, tableSessions],
  );

  const toggleRestaurantStatusPreview = useCallback(
    (restaurantId: string) => {
      setRestaurants((prev) =>
        prev.map((r) =>
          r.id === restaurantId
            ? { ...r, status: r.status === 'active' ? 'suspended' : 'active' }
            : r,
        ),
      );
      pushToast({
        tone: 'demo',
        title: 'Tenant status toggled in UI Preview',
      });
    },
    [pushToast],
  );

  const addHotelPreview = useCallback(
    (hotelName: string, planId: string) => {
      const slug = hotelName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const newHotel: Restaurant = {
        id: crypto.randomUUID(),
        name: hotelName,
        slug,
        logoUrl: null,
        heroImageUrl: null,
        welcomeMessage: 'Welcome to ' + hotelName + '!',
        currency: 'INR',
        taxRatePercent: 5,
        serviceChargePercent: 0,
        gstNumber: null,
        address: null,
        phone: null,
        timezone: 'Asia/Kolkata',
        status: 'onboarding',
        subscriptionPlanId: planId,
        subscriptionStatus: 'active',
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      setRestaurants((prev) => [newHotel, ...prev]);

      // Create hotel admin staff member for the new hotel
      const hotelAdmin: StaffMember = {
        id: crypto.randomUUID(),
        restaurantId: newHotel.id,
        profileId: crypto.randomUUID(),
        fullName: hotelName + ' Admin',
        email: hotelName.toLowerCase().replace(/[^a-z0-9]/g, '') + '@hotelos.app',
        phone: null,
        roleCode: 'hotel_admin' as const,
        staffCode: 'ADM-HOTEL-' + Math.floor(Math.random() * 900 + 100),
        isActive: true,
        isOnline: false,
        lastSeenAt: new Date().toISOString(),
        assignedTableIds: [],
      };
      setStaff((prev) => [hotelAdmin, ...prev]);

      appendAudit('Vikramaditya Rao', 'hotel_admin', 'hotel.created', 'restaurant', newHotel.id, {
        hotelName,
        planId,
      });

      pushToast({
        tone: 'demo',
        title: `${hotelName} added to hotel directory`,
        description: 'Subscription activated and hotel admin staff member created in UI Preview.',
      });
    },
    [pushToast, appendAudit],
  );

  const value = useMemo<DemoPreviewContextValue>(
    () => ({
      isDemoMode: true,
      restaurants,
      activeRestaurant,
      plans,
      tables,
      tableSessions,
      guestSessions,
      activeTableId,
      activeGuestSessionId,
      setActiveTableId,
      setActiveGuestSessionId,
      categories,
      menuItems,
      orders,
      staff,
      waiterAssignments,
      serviceRequests,
      devices,
      bills,
      payments,
      auditLogs,
      analytics: DEMO_ANALYTICS,
      cart,
      kdsSoundEnabled,
      setKdsSoundEnabled,
      activeWaiterId,
      setActiveWaiterId,
      addToCart,
      updateCartQuantity,
      updateCartInstructions,
      clearCart,
      placeDemoOrder,
      releaseCourse,
      acceptOrder,
      updateCourseStatus,
      updateOrderItemStatus,
      createServiceRequest,
      updateServiceRequestStatus,
      toggleWaiterOnline,
      assignWaiterToTable,
      toggleMenuItemAvailability,
      addMenuItemPreview,
      updateMenuItemPrice,
      updateMenuItem,
      deleteMenuItem,
      addMenuCategory,
      updateMenuCategory,
      submitWaiterOrder,
      adjustOrderItemQuantity,
      cancelOrder,
      rotateTableQrPreview,
      updateRestaurantSettingsPreview,
      addTablePreview,
      inviteStaffPreview,
      recordDemoPaymentPreview,
      applyDemoDiscountPreview,
      closeTableSessionPreview,
      toggleRestaurantStatusPreview,
      addHotelPreview,
    }),
    [
      restaurants,
      activeRestaurant,
      plans,
      tables,
      tableSessions,
      guestSessions,
      activeTableId,
      activeGuestSessionId,
      categories,
      menuItems,
      orders,
      staff,
      waiterAssignments,
      serviceRequests,
      devices,
      bills,
      payments,
      auditLogs,
      cart,
      kdsSoundEnabled,
      activeWaiterId,
      addToCart,
      updateCartQuantity,
      updateCartInstructions,
      clearCart,
      placeDemoOrder,
      releaseCourse,
      acceptOrder,
      updateCourseStatus,
      updateOrderItemStatus,
      createServiceRequest,
      updateServiceRequestStatus,
      toggleWaiterOnline,
      assignWaiterToTable,
      toggleMenuItemAvailability,
      addMenuItemPreview,
      updateMenuItemPrice,
      updateMenuItem,
      deleteMenuItem,
      addMenuCategory,
      updateMenuCategory,
      submitWaiterOrder,
      adjustOrderItemQuantity,
      cancelOrder,
      rotateTableQrPreview,
      updateRestaurantSettingsPreview,
      addTablePreview,
      inviteStaffPreview,
      recordDemoPaymentPreview,
      applyDemoDiscountPreview,
      closeTableSessionPreview,
      toggleRestaurantStatusPreview,
      addHotelPreview,
    ],
  );

  return <DemoPreviewContext.Provider value={value}>{children}</DemoPreviewContext.Provider>;
}

export function useDemoPreview(): DemoPreviewContextValue {
  const ctx = useContext(DemoPreviewContext);
  if (!ctx) throw new Error('useDemoPreview must be used within DemoPreviewProvider');
  return ctx;
}
