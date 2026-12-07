import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  COURSE_STATUSES,
  COURSE_TYPES,
  createServiceRequestSchema,
  hardwareEventWebhookSchema,
  ORDER_ITEM_STATUSES,
  PAYMENT_METHODS,
  placeOrderSchema,
  resolveQrSchema,
  simulateHardwareButtonSchema,
  updateCourseStatusSchema,
  updateServiceRequestStatusSchema,
  upsertMenuItemSchema,
  upsertTableSchema,
  verifyManualPaymentSchema,
} from '@hotelos/shared';
import { z } from 'zod';
import { isSupabaseConfigured } from '../config/env.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { ApiError } from '../services/errors.js';
import type { SmartServeStore } from '../services/storeTypes.js';

const asyncRoute =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res, next).catch(next);
  };

function parseOrThrow<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid request payload', result.error.flatten());
  }
  return result.data;
}

function paramStr(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export function createApiRouter(store: SmartServeStore): Router {
  const router = Router();
  const { requireStaff, requireGuest } = createAuthMiddleware(store);

  const opsStaff = requireStaff(['hotel_admin', 'restaurant_admin', 'manager']);
  const adminStaff = requireStaff(['hotel_admin', 'restaurant_admin']);
  const kitchenStaff = requireStaff(['chef', 'manager', 'restaurant_admin', 'hotel_admin']);
  const waiterStaff = requireStaff(['waiter', 'manager', 'restaurant_admin', 'hotel_admin']);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      storeMode: store.mode,
      supabaseConfigured: isSupabaseConfigured,
      timestamp: new Date().toISOString(),
    });
  });

  // Auth Profile
  router.get(
    '/auth/staff-profile',
    requireStaff(['super_admin', 'hotel_admin', 'restaurant_admin', 'manager', 'chef', 'waiter']),
    asyncRoute(async (req, res) => {
      res.json({ profile: req.staffAuth });
    }),
  );

  // Customer QR & Ordering
  router.post(
    '/customer/qr/resolve',
    asyncRoute(async (req, res) => {
      const payload = parseOrThrow(resolveQrSchema, req.body);
      const result = await store.resolveQr(payload);
      res.json(result);
    }),
  );

  router.get(
    '/customer/menu',
    requireGuest,
    asyncRoute(async (req, res) => {
      const menu = await store.getMenu(req.guestClaims!.rid);
      res.json(menu);
    }),
  );

  router.get(
    '/customer/session/state',
    requireGuest,
    asyncRoute(async (req, res) => {
      const state = await store.getCustomerSessionState(req.guestClaims!);
      res.json(state);
    }),
  );

  router.post(
    '/customer/orders',
    requireGuest,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(placeOrderSchema, req.body);
      const verified = await store.verifyGuestClaims(req.guestClaims!);
      const result = await store.placeOrder({
        restaurantId: req.guestClaims!.rid,
        tableId: req.guestClaims!.tid,
        tableSessionId: req.guestClaims!.sid,
        guestSessionId: req.guestClaims!.sub,
        guestDisplayName: verified.guest.displayName,
        placedByRole: 'guest',
        idempotencyKey: body.idempotencyKey,
        specialNotes: body.specialNotes,
        items: body.items,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    }),
  );

  router.post(
    '/customer/orders/:orderId/courses/:courseType/release',
    requireGuest,
    asyncRoute(async (req, res) => {
      const courseType = z.enum(COURSE_TYPES).parse(req.params.courseType);
      const order = await store.releaseCourse({
        restaurantId: req.guestClaims!.rid,
        orderId: paramStr(req.params.orderId),
        courseType,
        releasedByType: 'customer',
        restrictToTableSessionId: req.guestClaims!.sid,
      });
      res.json({ order });
    }),
  );

  router.post(
    '/customer/service-requests',
    requireGuest,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(createServiceRequestSchema, req.body);
      const result = await store.createServiceRequest({
        restaurantId: req.guestClaims!.rid,
        tableId: req.guestClaims!.tid,
        tableSessionId: req.guestClaims!.sid,
        guestSessionId: req.guestClaims!.sub,
        requestType: body.requestType,
        quantity: body.quantity,
        notes: body.notes,
        source: 'customer_app',
        idempotencyKey: body.idempotencyKey,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    }),
  );

  router.get(
    '/customer/bill',
    requireGuest,
    asyncRoute(async (req, res) => {
      const result = await store.generateSessionBill({
        restaurantId: req.guestClaims!.rid,
        tableSessionId: req.guestClaims!.sid,
        actorName: 'Guest',
        actorRole: 'guest',
      });
      res.json(result);
    }),
  );

  router.post(
    '/customer/payments/initiate',
    requireGuest,
    asyncRoute(async (req, res) => {
      const { method } = parseOrThrow(z.object({ method: z.enum(PAYMENT_METHODS) }), req.body);
      const result = await store.initiateCustomerPayment({
        restaurantId: req.guestClaims!.rid,
        tableSessionId: req.guestClaims!.sid,
        method,
      });
      res.status(201).json(result);
    }),
  );

  // Kitchen Display System (KDS)
  router.get(
    '/kitchen/queue',
    kitchenStaff,
    asyncRoute(async (req, res) => {
      const queue = await store.getKitchenQueue(req.staffAuth!.restaurantId!);
      res.json(queue);
    }),
  );

  router.patch(
    '/kitchen/orders/:orderId/accept',
    kitchenStaff,
    asyncRoute(async (req, res) => {
      const order = await store.acceptOrder(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.orderId),
        req.staffAuth!.memberId,
      );
      res.json({ order });
    }),
  );

  router.post(
    '/kitchen/orders/:orderId/courses/:courseType/release',
    kitchenStaff,
    asyncRoute(async (req, res) => {
      const courseType = z.enum(COURSE_TYPES).parse(req.params.courseType);
      const order = await store.releaseCourse({
        restaurantId: req.staffAuth!.restaurantId!,
        orderId: paramStr(req.params.orderId),
        courseType,
        releasedByType: 'chef',
      });
      res.json({ order });
    }),
  );

  router.patch(
    '/kitchen/courses/:courseId/status',
    kitchenStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(updateCourseStatusSchema, req.body);
      if (!COURSE_STATUSES.includes(body.status)) {
        throw new ApiError(400, 'INVALID_STATUS', 'Invalid course status');
      }
      const order = await store.updateCourseStatus(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.courseId),
        body.status,
      );
      res.json({ order });
    }),
  );

  router.patch(
    '/kitchen/items/:itemId/status',
    kitchenStaff,
    asyncRoute(async (req, res) => {
      const { status } = parseOrThrow(z.object({ status: z.enum(ORDER_ITEM_STATUSES) }), req.body);
      const order = await store.updateOrderItemStatus(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.itemId),
        status,
      );
      res.json({ order });
    }),
  );

  // Waiter PWA
  router.get(
    '/waiter/dashboard',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const targetMemberId = (req.query.waiterId as string) || req.staffAuth!.memberId!;
      const dashboard = await store.getWaiterDashboard(
        req.staffAuth!.restaurantId!,
        targetMemberId,
      );
      res.json(dashboard);
    }),
  );

  router.patch(
    '/waiter/status',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const { isOnline } = parseOrThrow(z.object({ isOnline: z.boolean() }), req.body);
      const waiter = await store.setWaiterOnline(
        req.staffAuth!.restaurantId!,
        req.staffAuth!.memberId!,
        isOnline,
      );
      res.json({ waiter });
    }),
  );

  router.post(
    '/waiter/orders',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(
        placeOrderSchema.extend({ tableId: z.string().uuid() }),
        req.body,
      );
      const resolved = await store.resolveQr({
        qrToken: (
          await store.getManagerOverview(req.staffAuth!.restaurantId!)
        ).tables.find((t) => t.id === body.tableId)?.qrToken ?? '',
      });
      const result = await store.placeOrder({
        restaurantId: req.staffAuth!.restaurantId!,
        tableId: body.tableId,
        tableSessionId: resolved.tableSession.id,
        guestSessionId: null,
        guestDisplayName: `Walk-in · ${req.staffAuth!.fullName}`,
        placedByRole: 'waiter',
        idempotencyKey: body.idempotencyKey,
        specialNotes: body.specialNotes,
        items: body.items,
      });
      res.status(201).json(result);
    }),
  );

  router.patch(
    '/waiter/orders/:orderId/items/:itemId',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const { delta } = parseOrThrow(z.object({ delta: z.number().int() }), req.body);
      const order = await store.adjustOrderItemQuantity(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.orderId),
        paramStr(req.params.itemId),
        delta,
      );
      res.json({ order });
    }),
  );

  router.post(
    '/waiter/orders/:orderId/cancel',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const { reason } = parseOrThrow(z.object({ reason: z.string().min(2).max(200) }), req.body);
      const order = await store.cancelOrder(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.orderId),
        reason,
        req.staffAuth!.fullName,
        req.staffAuth!.roleCode ?? 'waiter',
      );
      res.json({ order });
    }),
  );

  router.patch(
    '/waiter/requests/:requestId/status',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(updateServiceRequestStatusSchema, req.body);
      const request = await store.updateServiceRequestStatus({
        restaurantId: req.staffAuth!.restaurantId!,
        requestId: paramStr(req.params.requestId),
        status: body.status,
        actorMemberId: req.staffAuth!.memberId,
        actorRole: req.staffAuth!.roleCode ?? 'waiter',
      });
      res.json({ request });
    }),
  );

  router.patch(
    '/waiter/courses/:courseId/served',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const order = await store.updateCourseStatus(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.courseId),
        'served',
      );
      res.json({ order });
    }),
  );

  // Manager Operations
  router.get(
    '/manager/overview',
    opsStaff,
    asyncRoute(async (req, res) => {
      const overview = await store.getManagerOverview(req.staffAuth!.restaurantId!);
      res.json(overview);
    }),
  );

  router.put(
    '/manager/waiter-assignments',
    opsStaff,
    asyncRoute(async (req, res) => {
      const { tableId, waiterMemberId } = parseOrThrow(
        z.object({ tableId: z.string().uuid(), waiterMemberId: z.string() }),
        req.body,
      );
      await store.assignWaiterToTable(
        req.staffAuth!.restaurantId!,
        tableId,
        waiterMemberId,
        req.staffAuth!.memberId,
      );
      res.json({ ok: true });
    }),
  );

  router.post(
    '/manager/menu/items',
    opsStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(upsertMenuItemSchema, req.body);
      const item = await store.upsertMenuItem(req.staffAuth!.restaurantId!, body);
      res.status(201).json({ item });
    }),
  );

  router.patch(
    '/manager/menu/items/:itemId',
    opsStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(upsertMenuItemSchema.partial(), req.body);
      const item = await store.upsertMenuItem(req.staffAuth!.restaurantId!, {
        ...body,
        id: paramStr(req.params.itemId),
      });
      res.json({ item });
    }),
  );

  router.delete(
    '/manager/menu/items/:itemId',
    opsStaff,
    asyncRoute(async (req, res) => {
      await store.deleteMenuItem(req.staffAuth!.restaurantId!, paramStr(req.params.itemId));
      res.json({ ok: true });
    }),
  );

  router.post(
    '/manager/menu/categories',
    opsStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(
        z.object({
          name: z.string().min(2).max(60),
          defaultCourse: z.enum(COURSE_TYPES).default('main_course'),
        }),
        req.body,
      );
      const category = await store.upsertMenuCategory(req.staffAuth!.restaurantId!, body);
      res.status(201).json({ category });
    }),
  );

  router.get(
    '/manager/analytics',
    opsStaff,
    asyncRoute(async (req, res) => {
      const analytics = await store.getAnalytics(req.staffAuth!.restaurantId!);
      res.json(analytics);
    }),
  );

  router.post(
    '/manager/hardware/simulate',
    opsStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(simulateHardwareButtonSchema, req.body);
      const result = await store.createServiceRequest({
        restaurantId: req.staffAuth!.restaurantId!,
        tableId: body.tableId,
        requestType: body.requestType,
        quantity: body.quantity,
        notes: body.notes ?? 'Simulated wireless table button event',
        source: 'hardware_simulation',
      });
      res.status(201).json(result);
    }),
  );

  router.post(
    '/manager/tables/:tableId/close',
    opsStaff,
    asyncRoute(async (req, res) => {
      const result = await store.closeTableSession({
        restaurantId: req.staffAuth!.restaurantId!,
        tableId: paramStr(req.params.tableId),
        closedByMemberId: req.staffAuth!.memberId,
        actorName: req.staffAuth!.fullName,
      });
      res.json(result);
    }),
  );

  // Billing & Verified Payments
  router.post(
    '/billing/sessions/:sessionId/generate',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(
        z.object({
          discountAmount: z.number().min(0).optional(),
          discountReason: z.string().max(200).optional(),
        }),
        req.body ?? {},
      );
      if (
        body.discountAmount &&
        body.discountAmount > 0 &&
        req.staffAuth!.roleCode === 'waiter'
      ) {
        throw new ApiError(403, 'DISCOUNT_RESTRICTED', 'Discounts must be authorized by manager or admin');
      }
      const result = await store.generateSessionBill({
        restaurantId: req.staffAuth!.restaurantId!,
        tableSessionId: paramStr(req.params.sessionId),
        discountAmount: body.discountAmount,
        discountReason: body.discountReason,
        actorName: req.staffAuth!.fullName,
        actorRole: req.staffAuth!.roleCode ?? 'staff',
      });
      res.json(result);
    }),
  );

  router.post(
    '/billing/payments/verify-manual',
    waiterStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(verifyManualPaymentSchema, req.body);
      const result = await store.verifyManualPayment({
        restaurantId: req.staffAuth!.restaurantId!,
        billId: body.billId,
        method: body.method,
        amount: body.amount,
        providerReference: body.providerReference,
        verifiedByMemberId: req.staffAuth!.memberId,
        verifiedByName: req.staffAuth!.fullName,
      });
      res.status(201).json(result);
    }),
  );

  // Physical Hardware Button Integration Webhook
  router.post(
    '/hardware/events',
    asyncRoute(async (req, res) => {
      const deviceUid = req.header('x-device-uid')?.trim() ?? '';
      const deviceKey = req.header('x-device-key')?.trim() ?? '';
      if (!deviceUid || !deviceKey) {
        throw new ApiError(401, 'MISSING_DEVICE_AUTH', 'x-device-uid and x-device-key required');
      }
      const body = parseOrThrow(hardwareEventWebhookSchema, req.body);
      const result = await store.authenticateAndIngestHardwareEvent({
        deviceUid,
        deviceApiKey: deviceKey,
        idempotencyKey: body.idempotencyKey,
        buttonKey: body.buttonKey,
        requestType: body.requestType,
        quantity: body.quantity,
      });
      res.status(result.deduplicated ? 200 : 201).json(result);
    }),
  );

  // Restaurant / Hotel Admin
  router.patch(
    '/admin/restaurant',
    adminStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(
        z.object({
          name: z.string().min(2).max(120).optional(),
          welcomeMessage: z.string().max(400).optional(),
          receiptHeader: z.string().max(120).optional(),
          taxRatePercent: z.number().min(0).max(50).optional(),
          serviceChargePercent: z.number().min(0).max(30).optional(),
          gstNumber: z.string().nullable().optional(),
          logoUrl: z.string().nullable().optional(),
        }),
        req.body,
      );
      const restaurant = await store.updateRestaurantSettings(req.staffAuth!.restaurantId!, body);
      res.json({ restaurant });
    }),
  );

  router.post(
    '/admin/tables',
    adminStaff,
    asyncRoute(async (req, res) => {
      const body = parseOrThrow(upsertTableSchema, req.body);
      const table = await store.upsertTable(req.staffAuth!.restaurantId!, body);
      res.status(201).json({ table });
    }),
  );

  router.post(
    '/admin/tables/:tableId/rotate-qr',
    adminStaff,
    asyncRoute(async (req, res) => {
      const table = await store.rotateTableQr(
        req.staffAuth!.restaurantId!,
        paramStr(req.params.tableId),
        req.staffAuth!.fullName,
      );
      res.json({ table });
    }),
  );

  router.get(
    '/admin/devices',
    adminStaff,
    asyncRoute(async (req, res) => {
      const devices = await store.listDevices(req.staffAuth!.restaurantId!);
      res.json({ devices });
    }),
  );

  router.get(
    '/admin/audit-logs',
    opsStaff,
    asyncRoute(async (req, res) => {
      const logs = await store.listAuditLogs(req.staffAuth!.restaurantId!);
      res.json({ logs });
    }),
  );

  // Super Admin
  router.get(
    '/super-admin/overview',
    requireStaff(['super_admin']),
    asyncRoute(async (_req, res) => {
      const data = await store.listSuperAdminOverview();
      res.json(data);
    }),
  );

  router.patch(
    '/super-admin/restaurants/:restaurantId/toggle-status',
    requireStaff(['super_admin']),
    asyncRoute(async (req, res) => {
      const restaurant = await store.toggleRestaurantStatus(paramStr(req.params.restaurantId));
      res.json({ restaurant });
    }),
  );

  return router;
}
