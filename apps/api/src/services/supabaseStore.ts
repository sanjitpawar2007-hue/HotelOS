import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  calculateTaxBreakdown,
  COURSE_PRIORITY,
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
  type OrderItem,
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
import { apiEnv } from '../config/env.js';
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

function mapRestaurant(row: Record<string, any>): Restaurant {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoUrl: row.logo_url ?? null,
    heroImageUrl: row.hero_image_url ?? null,
    welcomeMessage: row.welcome_message ?? '',
    receiptHeader: row.receipt_header ?? 'Printable Guest Receipt',
    currency: row.currency ?? 'INR',
    taxRatePercent: Number(row.tax_rate_percent ?? 5),
    serviceChargePercent: Number(row.service_charge_percent ?? 0),
    gstNumber: row.gst_number ?? null,
    address: row.address ?? null,
    phone: row.phone ?? null,
    timezone: row.timezone ?? 'Asia/Kolkata',
    status: row.status,
    subscriptionPlanId: row.subscription_plan_id,
    subscriptionStatus: row.subscription_status,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

function mapTable(row: Record<string, any>): RestaurantTable {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableNumber: row.table_number,
    label: row.label,
    zone: row.zone,
    capacity: Number(row.capacity),
    qrToken: row.qr_token,
    qrVersion: Number(row.qr_version),
    status: row.status,
    posX: Number(row.pos_x ?? 0),
    posY: Number(row.pos_y ?? 0),
  };
}

function mapSession(row: Record<string, any>): TableSession {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    sessionCode: row.session_code,
    status: row.status,
    openedAt: row.opened_at,
    closedAt: row.closed_at ?? null,
    guestCount: Number(row.guest_count ?? 1),
    notes: row.notes ?? null,
  };
}

function mapCategory(row: Record<string, any>): MenuCategory {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    slug: row.slug,
    defaultCourse: row.default_course,
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
  };
}

function mapMenuItem(row: Record<string, any>): MenuItem {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description ?? '',
    price: Number(row.price),
    imageUrl: row.image_url,
    dietaryType: row.dietary_type,
    courseType: row.course_type,
    prepTimeMinutes: Number(row.prep_time_minutes ?? 15),
    isAvailable: Boolean(row.is_available),
    isFeatured: Boolean(row.is_featured),
    isPopular: Boolean(row.is_popular),
    sortOrder: Number(row.sort_order ?? 0),
    tags: Array.isArray(row.tags) ? row.tags : [],
  };
}

function mapBill(row: Record<string, any>): Bill {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableSessionId: row.table_session_id,
    billNumber: row.bill_number,
    subtotal: Number(row.subtotal),
    taxAmount: Number(row.tax_amount),
    serviceChargeAmount: Number(row.service_charge_amount),
    discountAmount: Number(row.discount_amount),
    discountReason: row.discount_reason ?? null,
    finalAmount: Number(row.final_amount),
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapPayment(row: Record<string, any>): Payment {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    billId: row.bill_id,
    tableSessionId: row.table_session_id,
    method: row.method,
    amount: Number(row.amount),
    status: row.status,
    provider: row.provider,
    providerReference: row.provider_reference ?? null,
    verifiedByName: row.verified_by ?? null,
    verifiedAt: row.verified_at ?? null,
    createdAt: row.created_at,
  };
}

export class SupabaseStore implements SmartServeStore {
  readonly mode = 'supabase' as const;
  private readonly db: SupabaseClient;
  private readonly authClient: SupabaseClient;

  constructor() {
    if (!apiEnv.SUPABASE_URL || !apiEnv.SUPABASE_SERVICE_ROLE_KEY || !apiEnv.SUPABASE_ANON_KEY) {
      throw new Error('SupabaseStore requires SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY');
    }
    this.db = createClient(apiEnv.SUPABASE_URL, apiEnv.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    this.authClient = createClient(apiEnv.SUPABASE_URL, apiEnv.SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private async broadcastSessionEvent(
    tableSessionId: string,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const { data: session } = await this.db
      .from('table_sessions')
      .select('channel_secret')
      .eq('id', tableSessionId)
      .maybeSingle();
    if (!session?.channel_secret) return;
    const topic = `session:${tableSessionId}:${session.channel_secret}`;
    try {
      const ch = this.db.channel(topic);
      await ch.send({ type: 'broadcast', event, payload });
      await this.db.removeChannel(ch);
    } catch {
      // Realtime broadcast failure must not roll back committed DB operations
    }
  }

  private async logAudit(
    restaurantId: string | null,
    actorName: string,
    actorRole: string,
    action: string,
    entityType: string,
    entityId: string | null,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.from('audit_logs').insert({
      restaurant_id: restaurantId,
      actor_name: actorName,
      actor_role: actorRole,
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata,
    });
  }

  private async hydrateOrders(orderRows: Record<string, any>[]): Promise<Order[]> {
    if (orderRows.length === 0) return [];
    const orderIds = orderRows.map((o) => o.id);
    const tableIds = Array.from(new Set(orderRows.map((o) => o.table_id)));

    const [{ data: tableRows }, { data: courseRows }, { data: itemRows }] = await Promise.all([
      this.db.from('tables').select('id, table_number').in('id', tableIds),
      this.db.from('order_courses').select('*').in('order_id', orderIds).order('priority_rank'),
      this.db.from('order_items').select('*').in('order_id', orderIds),
    ]);

    const tableMap = new Map((tableRows ?? []).map((t) => [t.id, t.table_number as string]));
    const itemsByCourse = new Map<string, OrderItem[]>();
    for (const row of itemRows ?? []) {
      const list = itemsByCourse.get(row.order_course_id) ?? [];
      list.push({
        id: row.id,
        restaurantId: row.restaurant_id,
        orderId: row.order_id,
        orderCourseId: row.order_course_id,
        menuItemId: row.menu_item_id,
        itemNameSnapshot: row.item_name_snapshot,
        unitPriceSnapshot: Number(row.unit_price_snapshot),
        dietaryTypeSnapshot: row.dietary_type_snapshot,
        prepTimeSnapshot: Number(row.prep_time_snapshot),
        quantity: Number(row.quantity),
        specialInstructions: row.special_instructions ?? null,
        status: row.status,
      });
      itemsByCourse.set(row.order_course_id, list);
    }

    const coursesByOrder = new Map<string, OrderCourse[]>();
    for (const row of courseRows ?? []) {
      const list = coursesByOrder.get(row.order_id) ?? [];
      list.push({
        id: row.id,
        restaurantId: row.restaurant_id,
        orderId: row.order_id,
        courseType: row.course_type,
        priorityRank: Number(row.priority_rank) as 1 | 2 | 3,
        status: row.status,
        releaseMode: row.release_mode,
        estimatedPrepMinutes: Number(row.estimated_prep_minutes),
        estimatedReadyAt: row.estimated_ready_at ?? null,
        releasedAt: row.released_at ?? null,
        releasedByType: row.released_by_type ?? null,
        startedAt: row.started_at ?? null,
        readyAt: row.ready_at ?? null,
        servedAt: row.served_at ?? null,
        items: itemsByCourse.get(row.id) ?? [],
      });
      coursesByOrder.set(row.order_id, list);
    }

    return orderRows.map((row) => ({
      id: row.id,
      restaurantId: row.restaurant_id,
      tableId: row.table_id,
      tableNumber: tableMap.get(row.table_id) ?? '??',
      tableSessionId: row.table_session_id,
      guestSessionId: row.guest_session_id ?? null,
      guestDisplayName: row.guest_display_name ?? 'Guest',
      placedByRole: row.placed_by_role,
      orderNumber: row.order_number,
      status: row.status,
      subtotal: Number(row.subtotal),
      taxAmount: Number(row.tax_amount),
      totalAmount: Number(row.total_amount),
      estimatedPrepMinutes: Number(row.estimated_prep_minutes),
      estimatedReadyAt: row.estimated_ready_at,
      specialNotes: row.special_notes ?? null,
      createdAt: row.created_at,
      acceptedAt: row.accepted_at ?? null,
      readyAt: row.ready_at ?? null,
      servedAt: row.served_at ?? null,
      cancelledAt: row.cancelled_at ?? null,
      cancellationReason: row.cancellation_reason ?? null,
      courses: coursesByOrder.get(row.id) ?? [],
    }));
  }

  private async hydrateServiceRequests(rows: Record<string, any>[]): Promise<ServiceRequest[]> {
    if (rows.length === 0) return [];
    const tableIds = Array.from(new Set(rows.map((r) => r.table_id)));
    const waiterIds = Array.from(
      new Set(rows.map((r) => r.assigned_waiter_id).filter(Boolean) as string[]),
    );

    const [{ data: tableRows }, { data: memberRows }] = await Promise.all([
      this.db.from('tables').select('id, table_number').in('id', tableIds),
      waiterIds.length > 0
        ? this.db
            .from('restaurant_members')
            .select('id, profiles(full_name)')
            .in('id', waiterIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const tableMap = new Map((tableRows ?? []).map((t) => [t.id, t.table_number as string]));
    const waiterMap = new Map(
      (memberRows ?? []).map((m: any) => [
        m.id as string,
        (m.profiles?.full_name as string | undefined) ?? 'Staff',
      ]),
    );

    return rows.map((row) => ({
      id: row.id,
      restaurantId: row.restaurant_id,
      tableId: row.table_id,
      tableNumber: tableMap.get(row.table_id) ?? '??',
      tableSessionId: row.table_session_id ?? null,
      guestSessionId: row.guest_session_id ?? null,
      requestType: row.request_type,
      quantity: row.quantity !== null ? Number(row.quantity) : null,
      notes: row.notes ?? null,
      source: row.source,
      isSimulated: Boolean(row.is_simulated),
      assignedWaiterId: row.assigned_waiter_id ?? null,
      assignedWaiterName: row.assigned_waiter_id
        ? waiterMap.get(row.assigned_waiter_id) ?? null
        : null,
      status: row.status,
      createdAt: row.created_at,
      acceptedAt: row.accepted_at ?? null,
      inProgressAt: row.in_progress_at ?? null,
      completedAt: row.completed_at ?? null,
    }));
  }

  async verifyStaffBearerToken(
    token: string,
    requestedRestaurantId?: string,
  ): Promise<StaffAuthContext> {
    const { data: userRes, error: authError } = await this.authClient.auth.getUser(token);
    if (authError || !userRes.user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired Supabase session token');
    }

    const { data: profile } = await this.db
      .from('profiles')
      .select('id, full_name, email, is_super_admin')
      .eq('id', userRes.user.id)
      .maybeSingle();

    if (!profile) {
      throw new ApiError(403, 'PROFILE_MISSING', 'Staff profile has not been provisioned');
    }

    let memberQuery = this.db
      .from('restaurant_members')
      .select('id, restaurant_id, is_active, roles(code)')
      .eq('profile_id', profile.id)
      .eq('is_active', true);

    if (requestedRestaurantId) {
      memberQuery = memberQuery.eq('restaurant_id', requestedRestaurantId);
    }

    const { data: memberships } = await memberQuery;
    const activeMember = memberships?.[0] as any;
    const roleCode: RoleCode | null = profile.is_super_admin
      ? 'super_admin'
      : (activeMember?.roles?.code ?? null);

    if (!profile.is_super_admin && !activeMember) {
      throw new ApiError(403, 'NO_MEMBERSHIP', 'User has no active restaurant membership');
    }

    const { data: assignments } = activeMember
      ? await this.db
          .from('waiter_assignments')
          .select('table_id')
          .eq('waiter_member_id', activeMember.id)
          .eq('is_active', true)
      : { data: [] };

    return {
      userId: userRes.user.id,
      email: profile.email,
      fullName: profile.full_name,
      isSuperAdmin: Boolean(profile.is_super_admin),
      memberId: activeMember?.id ?? null,
      restaurantId: activeMember?.restaurant_id ?? requestedRestaurantId ?? null,
      roleCode,
      assignedTableIds: (assignments ?? []).map((a: any) => a.table_id as string),
    };
  }

  async verifyGuestClaims(claims: GuestTokenPayload) {
    const [{ data: tableRow }, { data: sessionRow }, { data: guestRow }] = await Promise.all([
      this.db
        .from('tables')
        .select('*')
        .eq('id', claims.tid)
        .eq('restaurant_id', claims.rid)
        .maybeSingle(),
      this.db
        .from('table_sessions')
        .select('*')
        .eq('id', claims.sid)
        .in('status', ['active', 'billing'])
        .maybeSingle(),
      this.db
        .from('guest_sessions')
        .select('*')
        .eq('id', claims.sub)
        .eq('table_session_id', claims.sid)
        .maybeSingle(),
    ]);

    if (!tableRow || Number(tableRow.qr_version) !== claims.qrv) {
      throw new ApiError(401, 'QR_ROTATED', 'Table QR code has changed or is invalid');
    }
    if (!sessionRow) {
      throw new ApiError(401, 'SESSION_CLOSED', 'Table session is closed');
    }
    if (!guestRow) {
      throw new ApiError(401, 'INVALID_GUEST', 'Guest session invalid');
    }

    return {
      table: mapTable(tableRow),
      session: mapSession(sessionRow),
      guest: {
        id: guestRow.id,
        restaurantId: guestRow.restaurant_id,
        tableSessionId: guestRow.table_session_id,
        displayName: guestRow.display_name,
        lastActiveAt: guestRow.last_active_at,
        createdAt: guestRow.created_at,
      },
    };
  }

  async resolveQr(input: {
    qrToken: string;
    guestName?: string;
    existingGuestSessionId?: string;
  }) {
    const { data: tableRow } = await this.db
      .from('tables')
      .select('*')
      .eq('qr_token', input.qrToken)
      .maybeSingle();

    if (!tableRow || tableRow.status === 'inactive') {
      throw new ApiError(404, 'INVALID_QR', 'QR code not recognized or table inactive');
    }

    const { data: restRow } = await this.db
      .from('restaurants')
      .select('*')
      .eq('id', tableRow.restaurant_id)
      .maybeSingle();

    if (!restRow || restRow.status === 'suspended') {
      throw new ApiError(403, 'RESTAURANT_UNAVAILABLE', 'Restaurant unavailable');
    }

    let { data: sessionRow } = await this.db
      .from('table_sessions')
      .select('*')
      .eq('table_id', tableRow.id)
      .in('status', ['active', 'billing'])
      .maybeSingle();

    if (!sessionRow) {
      const channelSecret = crypto.randomBytes(16).toString('hex');
      const { data: inserted, error: insertErr } = await this.db
        .from('table_sessions')
        .insert({
          restaurant_id: restRow.id,
          table_id: tableRow.id,
          session_code: `SESS-T${tableRow.table_number}-${Math.floor(100 + Math.random() * 899)}`,
          channel_secret: channelSecret,
          status: 'active',
        })
        .select('*')
        .single();

      if (insertErr) {
        // Concurrent scan hit partial unique index -> fetch the winner row
        const { data: retryRow } = await this.db
          .from('table_sessions')
          .select('*')
          .eq('table_id', tableRow.id)
          .in('status', ['active', 'billing'])
          .single();
        sessionRow = retryRow;
      } else {
        sessionRow = inserted;
        await this.db.from('tables').update({ status: 'occupied' }).eq('id', tableRow.id);
      }
    }

    let guestRow: Record<string, any> | null = null;
    if (input.existingGuestSessionId) {
      const { data } = await this.db
        .from('guest_sessions')
        .select('*')
        .eq('id', input.existingGuestSessionId)
        .eq('table_session_id', sessionRow!.id)
        .maybeSingle();
      guestRow = data;
    }

    if (!guestRow) {
      const { count } = await this.db
        .from('guest_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('table_session_id', sessionRow!.id);

      const { data: createdGuest, error: guestErr } = await this.db
        .from('guest_sessions')
        .insert({
          restaurant_id: restRow.id,
          table_session_id: sessionRow!.id,
          display_name: input.guestName?.trim() || `Guest ${(count ?? 0) + 1}`,
        })
        .select('*')
        .single();
      if (guestErr) throw new ApiError(500, 'DB_ERROR', guestErr.message);
      guestRow = createdGuest;
    }

    const guestToken = signGuestToken({
      sub: guestRow!.id,
      sid: sessionRow!.id,
      tid: tableRow.id,
      rid: restRow.id,
      qrv: Number(tableRow.qr_version),
    });

    return {
      restaurant: mapRestaurant(restRow),
      table: mapTable(tableRow),
      tableSession: mapSession(sessionRow!),
      guestSession: {
        id: guestRow!.id,
        restaurantId: guestRow!.restaurant_id,
        tableSessionId: guestRow!.table_session_id,
        displayName: guestRow!.display_name,
        lastActiveAt: guestRow!.last_active_at,
        createdAt: guestRow!.created_at,
      },
      guestToken,
      channelTopic: `session:${sessionRow!.id}:${sessionRow!.channel_secret}`,
    };
  }

  async getMenu(restaurantId: string) {
    const [{ data: catRows }, { data: itemRows }] = await Promise.all([
      this.db
        .from('menu_categories')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .order('sort_order'),
      this.db
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('sort_order'),
    ]);

    return {
      categories: (catRows ?? []).map(mapCategory),
      items: (itemRows ?? []).map(mapMenuItem),
    };
  }

  async getCustomerSessionState(claims: GuestTokenPayload): Promise<CustomerSessionState> {
    const { table, session, guest } = await this.verifyGuestClaims(claims);
    const [{ data: restRow }, { data: orderRows }, { data: reqRows }, { data: billRow }] =
      await Promise.all([
        this.db.from('restaurants').select('*').eq('id', claims.rid).single(),
        this.db
          .from('orders')
          .select('*')
          .eq('table_session_id', session.id)
          .order('created_at', { ascending: false }),
        this.db
          .from('service_requests')
          .select('*')
          .eq('table_session_id', session.id)
          .order('created_at', { ascending: false }),
        this.db.from('bills').select('*').eq('table_session_id', session.id).maybeSingle(),
      ]);

    const orders = await this.hydrateOrders(orderRows ?? []);
    const serviceRequests = await this.hydrateServiceRequests(reqRows ?? []);
    const { data: paymentRows } = billRow
      ? await this.db.from('payments').select('*').eq('bill_id', billRow.id)
      : { data: [] };

    return {
      restaurant: mapRestaurant(restRow!),
      table,
      tableSession: session,
      guestSessionId: guest.id,
      orders: orders.map((o) => ({ ...o, isMine: o.guestSessionId === guest.id })),
      serviceRequests,
      bill: billRow ? mapBill(billRow) : null,
      payments: (paymentRows ?? []).map(mapPayment),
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
    const { data: existingOrder } = await this.db
      .from('orders')
      .select('*')
      .eq('restaurant_id', input.restaurantId)
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();

    if (existingOrder) {
      const [hydrated] = await this.hydrateOrders([existingOrder]);
      return { order: hydrated!, deduplicated: true };
    }

    const itemIds = input.items.map((i) => i.menuItemId);
    const [{ data: restRow }, { data: menuRows }, { count: backlogCount }] = await Promise.all([
      this.db.from('restaurants').select('*').eq('id', input.restaurantId).single(),
      this.db
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', input.restaurantId)
        .in('id', itemIds),
      this.db
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('restaurant_id', input.restaurantId)
        .in('status', ['received', 'accepted', 'preparing']),
    ]);

    if (!restRow) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    const menuMap = new Map((menuRows ?? []).map((m) => [m.id as string, mapMenuItem(m)]));

    const resolved = input.items.map((line) => {
      const menuItem = menuMap.get(line.menuItemId);
      if (!menuItem) {
        throw new ApiError(400, 'INVALID_MENU_ITEM', `Menu item ${line.menuItemId} not found`);
      }
      if (!menuItem.isAvailable) {
        throw new ApiError(409, 'ITEM_UNAVAILABLE', `${menuItem.name} is sold out`);
      }
      return {
        menuItem,
        quantity: line.quantity,
        instructions: line.specialInstructions?.trim() || null,
      };
    });

    const byCourse = new Map<CourseType, typeof resolved>();
    for (const r of resolved) {
      const list = byCourse.get(r.menuItem.courseType) ?? [];
      list.push(r);
      byCourse.set(r.menuItem.courseType, list);
    }

    const presentCourses = Array.from(byCourse.keys());
    const subtotal = roundMoney(
      resolved.reduce((sum, e) => sum + e.menuItem.price * e.quantity, 0),
    );
    const breakdown = calculateTaxBreakdown(
      subtotal,
      Number(restRow.tax_rate_percent),
      Number(restRow.service_charge_percent),
    );

    const courseEtas = presentCourses.map((courseType) =>
      estimatePrepMinutes({
        itemPrepMinutes: byCourse.get(courseType)!.map((x) => x.menuItem.prepTimeMinutes),
        activeKitchenBacklogCount: backlogCount ?? 0,
        coursePriorityRank: COURSE_PRIORITY[courseType],
      }),
    );
    const maxEta = Math.max(...courseEtas);

    const { data: orderRow, error: orderErr } = await this.db
      .from('orders')
      .insert({
        restaurant_id: input.restaurantId,
        table_id: input.tableId,
        table_session_id: input.tableSessionId,
        guest_session_id: input.guestSessionId,
        guest_display_name: input.guestDisplayName,
        placed_by_role: input.placedByRole,
        order_number: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        idempotency_key: input.idempotencyKey,
        status: 'received',
        subtotal: breakdown.subtotal,
        tax_amount: breakdown.taxAmount,
        total_amount: breakdown.finalAmount,
        estimated_prep_minutes: maxEta,
        estimated_ready_at: new Date(Date.now() + maxEta * 60_000).toISOString(),
        special_notes: input.specialNotes?.trim() || null,
      })
      .select('*')
      .single();

    if (orderErr || !orderRow) {
      throw new ApiError(500, 'ORDER_INSERT_FAILED', orderErr?.message ?? 'Could not create order');
    }

    for (let idx = 0; idx < presentCourses.length; idx++) {
      const courseType = presentCourses[idx]!;
      const entries = byCourse.get(courseType)!;
      const initial = getInitialCourseState(courseType, presentCourses);
      const estMins = courseEtas[idx]!;

      const { data: courseRow, error: courseErr } = await this.db
        .from('order_courses')
        .insert({
          restaurant_id: input.restaurantId,
          order_id: orderRow.id,
          course_type: courseType,
          priority_rank: COURSE_PRIORITY[courseType],
          status: initial.status,
          release_mode: initial.releaseMode,
          estimated_prep_minutes: estMins,
          estimated_ready_at:
            initial.status === 'pending'
              ? new Date(Date.now() + estMins * 60_000).toISOString()
              : null,
          released_at: initial.status === 'pending' ? new Date().toISOString() : null,
          released_by_type: initial.status === 'pending' ? 'system' : null,
        })
        .select('*')
        .single();

      if (courseErr || !courseRow) {
        throw new ApiError(500, 'COURSE_INSERT_FAILED', courseErr?.message ?? 'Course create failed');
      }

      const { error: itemsErr } = await this.db.from('order_items').insert(
        entries.map((e) => ({
          restaurant_id: input.restaurantId,
          order_id: orderRow.id,
          order_course_id: courseRow.id,
          menu_item_id: e.menuItem.id,
          item_name_snapshot: e.menuItem.name,
          unit_price_snapshot: e.menuItem.price,
          dietary_type_snapshot: e.menuItem.dietaryType,
          prep_time_snapshot: e.menuItem.prepTimeMinutes,
          quantity: e.quantity,
          special_instructions: e.instructions,
          status: 'pending',
        })),
      );
      if (itemsErr) throw new ApiError(500, 'ITEMS_INSERT_FAILED', itemsErr.message);
    }

    const [hydrated] = await this.hydrateOrders([orderRow]);
    await this.logAudit(
      input.restaurantId,
      input.guestDisplayName,
      input.placedByRole,
      'order.placed',
      'order',
      orderRow.id,
      { orderNumber: orderRow.order_number },
    );
    await this.broadcastSessionEvent(input.tableSessionId, 'order.created', {
      orderId: orderRow.id,
    });
    return { order: hydrated!, deduplicated: false };
  }

  async releaseCourse(input: {
    restaurantId: string;
    orderId: string;
    courseType: CourseType;
    releasedByType: 'customer' | 'chef' | 'manager';
    restrictToTableSessionId?: string;
  }) {
    const { data: orderRow } = await this.db
      .from('orders')
      .select('*')
      .eq('id', input.orderId)
      .eq('restaurant_id', input.restaurantId)
      .maybeSingle();

    if (!orderRow) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (
      input.restrictToTableSessionId &&
      orderRow.table_session_id !== input.restrictToTableSessionId
    ) {
      throw new ApiError(403, 'FORBIDDEN', 'Cannot release another table course');
    }

    const { data: courseRow } = await this.db
      .from('order_courses')
      .select('*')
      .eq('order_id', orderRow.id)
      .eq('course_type', input.courseType)
      .maybeSingle();

    if (!courseRow) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course not found');
    if (courseRow.status !== 'held') {
      throw new ApiError(409, 'INVALID_COURSE_STATE', `Course is already ${courseRow.status}`);
    }

    await this.db
      .from('order_courses')
      .update({
        status: 'released',
        release_mode:
          input.releasedByType === 'customer' ? 'customer_requested' : 'manual_chef',
        released_at: new Date().toISOString(),
        released_by_type: input.releasedByType,
        estimated_ready_at: new Date(
          Date.now() + Number(courseRow.estimated_prep_minutes) * 60_000,
        ).toISOString(),
      })
      .eq('id', courseRow.id);

    await this.broadcastSessionEvent(orderRow.table_session_id, 'course.released', {
      orderId: orderRow.id,
      courseType: input.courseType,
    });

    const [hydrated] = await this.hydrateOrders([orderRow]);
    return hydrated!;
  }

  async getKitchenQueue(restaurantId: string) {
    const [{ data: orderRows }, { data: reqRows }] = await Promise.all([
      this.db
        .from('orders')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(80),
      this.db
        .from('service_requests')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .in('status', ['new', 'accepted', 'in_progress']),
    ]);

    return {
      orders: await this.hydrateOrders(orderRows ?? []),
      activeServiceRequests: await this.hydrateServiceRequests(reqRows ?? []),
    };
  }

  async acceptOrder(restaurantId: string, orderId: string, memberId: string | null) {
    const { data: orderRow } = await this.db
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();

    if (!orderRow) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    const nowIso = new Date().toISOString();

    await this.db
      .from('orders')
      .update({
        status: orderRow.status === 'received' ? 'accepted' : orderRow.status,
        accepted_at: orderRow.accepted_at ?? nowIso,
        accepted_by: memberId,
      })
      .eq('id', orderId);

    await this.db
      .from('order_courses')
      .update({ released_at: nowIso })
      .eq('order_id', orderId)
      .eq('status', 'pending')
      .is('released_at', null);

    await this.broadcastSessionEvent(orderRow.table_session_id, 'order.accepted', { orderId });
    const { data: fresh } = await this.db.from('orders').select('*').eq('id', orderId).single();
    const [hydrated] = await this.hydrateOrders([fresh!]);
    return hydrated!;
  }

  async updateCourseStatus(restaurantId: string, courseId: string, status: CourseStatus) {
    const { data: courseRow } = await this.db
      .from('order_courses')
      .select('*')
      .eq('id', courseId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();

    if (!courseRow) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course not found');
    const nowIso = new Date().toISOString();

    await this.db
      .from('order_courses')
      .update({
        status,
        started_at: status === 'preparing' ? courseRow.started_at ?? nowIso : courseRow.started_at,
        ready_at: status === 'ready' ? nowIso : courseRow.ready_at,
        served_at: status === 'served' ? nowIso : courseRow.served_at,
      })
      .eq('id', courseId);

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

    await this.db
      .from('order_items')
      .update({ status: mappedItemStatus })
      .eq('order_course_id', courseId);

    const { data: allCourses } = await this.db
      .from('order_courses')
      .select('status')
      .eq('order_id', courseRow.order_id);

    const nextOrderStatus = deriveOrderStatusFromCourses(
      (allCourses ?? []) as Array<{ status: CourseStatus }>,
      true,
    );

    const { data: updatedOrder } = await this.db
      .from('orders')
      .update({
        status: nextOrderStatus,
        ready_at: nextOrderStatus === 'ready' ? nowIso : undefined,
        served_at: nextOrderStatus === 'served' ? nowIso : undefined,
      })
      .eq('id', courseRow.order_id)
      .select('*')
      .single();

    await this.broadcastSessionEvent(updatedOrder!.table_session_id, `course.${status}`, {
      orderId: updatedOrder!.id,
      courseId,
    });

    const [hydrated] = await this.hydrateOrders([updatedOrder!]);
    return hydrated!;
  }

  async updateOrderItemStatus(restaurantId: string, itemId: string, status: OrderItemStatus) {
    const { data: itemRow } = await this.db
      .from('order_items')
      .select('*')
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (!itemRow) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Order item not found');

    await this.db.from('order_items').update({ status }).eq('id', itemId);
    const { data: siblings } = await this.db
      .from('order_items')
      .select('status')
      .eq('order_course_id', itemRow.order_course_id);

    const allReady = (siblings ?? []).every(
      (s) => s.status === 'ready' || s.status === 'served',
    );
    if (allReady) {
      return this.updateCourseStatus(restaurantId, itemRow.order_course_id, 'ready');
    }
    const { data: orderRow } = await this.db
      .from('orders')
      .select('*')
      .eq('id', itemRow.order_id)
      .single();
    const [hydrated] = await this.hydrateOrders([orderRow!]);
    return hydrated!;
  }

  async getWaiterDashboard(restaurantId: string, waiterMemberId: string) {
    const { data: memberRow } = await this.db
      .from('restaurant_members')
      .select('*, profiles(full_name, email, phone), roles(code)')
      .eq('id', waiterMemberId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();

    if (!memberRow) throw new ApiError(404, 'WAITER_NOT_FOUND', 'Waiter not found');

    const { data: assignRows } = await this.db
      .from('waiter_assignments')
      .select('table_id')
      .eq('waiter_member_id', waiterMemberId)
      .eq('is_active', true);

    const tableIds = (assignRows ?? []).map((a) => a.table_id as string);
    const [{ data: tableRows }, { data: reqRows }, { data: orderRows }] = await Promise.all([
      tableIds.length > 0
        ? this.db.from('tables').select('*').in('id', tableIds)
        : Promise.resolve({ data: [] as any[] }),
      this.db
        .from('service_requests')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('assigned_waiter_id', waiterMemberId)
        .order('created_at', { ascending: false })
        .limit(60),
      tableIds.length > 0
        ? this.db
            .from('orders')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .in('table_id', tableIds)
            .not('status', 'in', '(completed,cancelled)')
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const orders = await this.hydrateOrders(orderRows ?? []);
    const readyCourses = orders.flatMap((o) =>
      o.courses
        .filter((c) => c.status === 'ready')
        .map((c) => ({
          orderId: o.id,
          orderNumber: o.orderNumber,
          tableNumber: o.tableNumber,
          course: c,
        })),
    );

    const m: any = memberRow;
    return {
      waiter: {
        id: m.id,
        restaurantId: m.restaurant_id,
        profileId: m.profile_id,
        fullName: m.profiles?.full_name ?? 'Waiter',
        email: m.profiles?.email ?? '',
        phone: m.profiles?.phone ?? null,
        roleCode: m.roles?.code ?? 'waiter',
        staffCode: m.staff_code,
        isActive: m.is_active,
        isOnline: m.is_online,
        lastSeenAt: m.last_seen_at,
        assignedTableIds: tableIds,
      },
      assignedTables: (tableRows ?? []).map(mapTable),
      serviceRequests: await this.hydrateServiceRequests(reqRows ?? []),
      readyCourses,
      liveOrders: orders,
    };
  }

  async setWaiterOnline(restaurantId: string, memberId: string, isOnline: boolean) {
    await this.db
      .from('restaurant_members')
      .update({ is_online: isOnline, last_seen_at: new Date().toISOString() })
      .eq('id', memberId)
      .eq('restaurant_id', restaurantId);
    const dash = await this.getWaiterDashboard(restaurantId, memberId);
    return dash.waiter;
  }

  async adjustOrderItemQuantity(
    restaurantId: string,
    orderId: string,
    itemId: string,
    delta: number,
  ) {
    const { data: orderRow } = await this.db
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();

    if (!orderRow) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (['ready', 'served', 'completed', 'cancelled'].includes(orderRow.status)) {
      throw new ApiError(409, 'ORDER_LOCKED', 'Order can no longer be edited');
    }

    const { data: itemRow } = await this.db
      .from('order_items')
      .select('*')
      .eq('id', itemId)
      .eq('order_id', orderId)
      .maybeSingle();
    if (!itemRow) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Item not found');

    const nextQty = Number(itemRow.quantity) + delta;
    if (nextQty <= 0) {
      await this.db.from('order_items').delete().eq('id', itemId);
    } else {
      await this.db.from('order_items').update({ quantity: nextQty }).eq('id', itemId);
    }

    const [{ data: remainingItems }, { data: restRow }] = await Promise.all([
      this.db.from('order_items').select('*').eq('order_id', orderId),
      this.db.from('restaurants').select('*').eq('id', restaurantId).single(),
    ]);
    const subtotal = roundMoney(
      (remainingItems ?? []).reduce(
        (s, i) => s + Number(i.unit_price_snapshot) * Number(i.quantity),
        0,
      ),
    );
    const breakdown = calculateTaxBreakdown(
      subtotal,
      Number(restRow!.tax_rate_percent),
      Number(restRow!.service_charge_percent),
    );
    const { data: updatedOrder } = await this.db
      .from('orders')
      .update({
        subtotal: breakdown.subtotal,
        tax_amount: breakdown.taxAmount,
        total_amount: breakdown.finalAmount,
      })
      .eq('id', orderId)
      .select('*')
      .single();

    const [hydrated] = await this.hydrateOrders([updatedOrder!]);
    return hydrated!;
  }

  async cancelOrder(
    restaurantId: string,
    orderId: string,
    reason: string,
    actorName: string,
    actorRole: string,
  ) {
    const { data: orderRow } = await this.db
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (!orderRow) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found');
    if (['served', 'completed'].includes(orderRow.status)) {
      throw new ApiError(409, 'ALREADY_SERVED', 'Served orders cannot be cancelled');
    }

    const { data: updated } = await this.db
      .from('orders')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancellation_reason: reason,
      })
      .eq('id', orderId)
      .select('*')
      .single();

    await this.db.from('order_courses').update({ status: 'cancelled' }).eq('order_id', orderId);
    await this.db.from('order_items').update({ status: 'cancelled' }).eq('order_id', orderId);
    await this.logAudit(restaurantId, actorName, actorRole, 'order.cancelled', 'order', orderId, {
      reason,
    });
    const [hydrated] = await this.hydrateOrders([updated!]);
    return hydrated!;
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
      const { data: existing } = await this.db
        .from('service_requests')
        .select('*')
        .eq('restaurant_id', input.restaurantId)
        .eq('idempotency_key', input.idempotencyKey)
        .maybeSingle();
      if (existing) {
        const [hydrated] = await this.hydrateServiceRequests([existing]);
        return { request: hydrated!, deduplicated: true };
      }
    }

    const { data: assignment } = await this.db
      .from('waiter_assignments')
      .select('waiter_member_id')
      .eq('table_id', input.tableId)
      .eq('is_primary', true)
      .eq('is_active', true)
      .maybeSingle();

    const { data: inserted, error } = await this.db
      .from('service_requests')
      .insert({
        restaurant_id: input.restaurantId,
        table_id: input.tableId,
        table_session_id: input.tableSessionId ?? null,
        guest_session_id: input.guestSessionId ?? null,
        request_type: input.requestType,
        quantity: input.quantity ?? null,
        notes: input.notes?.trim() || null,
        source: input.source,
        is_simulated: input.source === 'hardware_simulation',
        hardware_device_id: input.hardwareDeviceId ?? null,
        assigned_waiter_id: assignment?.waiter_member_id ?? null,
        status: 'new',
        idempotency_key: input.idempotencyKey ?? null,
      })
      .select('*')
      .single();

    if (error || !inserted) throw new ApiError(500, 'SERVICE_REQUEST_FAILED', error?.message ?? 'Failed');

    if (assignment?.waiter_member_id) {
      await this.db.from('notifications').insert({
        restaurant_id: input.restaurantId,
        recipient_member_id: assignment.waiter_member_id,
        type: 'service_request.created',
        title: `New ${input.requestType} request`,
        body: input.notes?.trim() || 'Guest requested assistance',
        entity_type: 'service_request',
        entity_id: inserted.id,
      });
    }

    if (input.tableSessionId) {
      await this.broadcastSessionEvent(input.tableSessionId, 'service_request.created', {
        requestId: inserted.id,
      });
    }

    const [hydrated] = await this.hydrateServiceRequests([inserted]);
    return { request: hydrated!, deduplicated: false };
  }

  async updateServiceRequestStatus(input: {
    restaurantId: string;
    requestId: string;
    status: ServiceRequestStatus;
    actorMemberId: string | null;
    actorRole: RoleCode;
  }) {
    const { data: reqRow } = await this.db
      .from('service_requests')
      .select('*')
      .eq('id', input.requestId)
      .eq('restaurant_id', input.restaurantId)
      .maybeSingle();

    if (!reqRow) throw new ApiError(404, 'REQUEST_NOT_FOUND', 'Service request not found');
    if (
      input.actorRole === 'waiter' &&
      reqRow.assigned_waiter_id &&
      reqRow.assigned_waiter_id !== input.actorMemberId
    ) {
      throw new ApiError(403, 'WAITER_MISMATCH', 'Request assigned to another waiter');
    }

    const nowIso = new Date().toISOString();
    const { data: updated } = await this.db
      .from('service_requests')
      .update({
        status: input.status,
        accepted_at: input.status === 'accepted' ? reqRow.accepted_at ?? nowIso : reqRow.accepted_at,
        in_progress_at:
          input.status === 'in_progress' ? reqRow.in_progress_at ?? nowIso : reqRow.in_progress_at,
        completed_at: input.status === 'completed' ? nowIso : reqRow.completed_at,
        completed_by: input.status === 'completed' ? input.actorMemberId : reqRow.completed_by,
      })
      .eq('id', reqRow.id)
      .select('*')
      .single();

    if (reqRow.table_session_id) {
      await this.broadcastSessionEvent(
        reqRow.table_session_id,
        `service_request.${input.status}`,
        { requestId: reqRow.id },
      );
    }

    const [hydrated] = await this.hydrateServiceRequests([updated!]);
    return hydrated!;
  }

  async getManagerOverview(restaurantId: string) {
    const [
      { data: restRow },
      { data: tableRows },
      { data: sessionRows },
      { data: orderRows },
      { data: reqRows },
      { data: memberRows },
      { data: assignRows },
      { data: billRows },
      { data: payRows },
    ] = await Promise.all([
      this.db.from('restaurants').select('*').eq('id', restaurantId).maybeSingle(),
      this.db.from('tables').select('*').eq('restaurant_id', restaurantId).order('table_number'),
      this.db.from('table_sessions').select('*').eq('restaurant_id', restaurantId),
      this.db
        .from('orders')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(100),
      this.db
        .from('service_requests')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false })
        .limit(100),
      this.db
        .from('restaurant_members')
        .select('*, profiles(full_name, email, phone), roles(code)')
        .eq('restaurant_id', restaurantId),
      this.db
        .from('waiter_assignments')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true),
      this.db.from('bills').select('*').eq('restaurant_id', restaurantId),
      this.db.from('payments').select('*').eq('restaurant_id', restaurantId),
    ]);

    if (!restRow) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');

    const assignments: WaiterAssignment[] = (assignRows ?? []).map((a) => ({
      id: a.id,
      restaurantId: a.restaurant_id,
      tableId: a.table_id,
      waiterMemberId: a.waiter_member_id,
      shiftLabel: a.shift_label,
      isPrimary: Boolean(a.is_primary),
      isActive: Boolean(a.is_active),
    }));

    const staff: StaffMember[] = (memberRows ?? []).map((m: any) => ({
      id: m.id,
      restaurantId: m.restaurant_id,
      profileId: m.profile_id,
      fullName: m.profiles?.full_name ?? 'Staff',
      email: m.profiles?.email ?? '',
      phone: m.profiles?.phone ?? null,
      roleCode: m.roles?.code ?? 'waiter',
      staffCode: m.staff_code,
      isActive: Boolean(m.is_active),
      isOnline: Boolean(m.is_online),
      lastSeenAt: m.last_seen_at,
      assignedTableIds: assignments
        .filter((a) => a.waiterMemberId === m.id && a.isActive)
        .map((a) => a.tableId),
    }));

    return {
      restaurant: mapRestaurant(restRow),
      tables: (tableRows ?? []).map(mapTable),
      tableSessions: (sessionRows ?? []).map(mapSession),
      orders: await this.hydrateOrders(orderRows ?? []),
      serviceRequests: await this.hydrateServiceRequests(reqRows ?? []),
      staff,
      waiterAssignments: assignments,
      bills: (billRows ?? []).map(mapBill),
      payments: (payRows ?? []).map(mapPayment),
    };
  }

  async assignWaiterToTable(
    restaurantId: string,
    tableId: string,
    waiterMemberId: string,
    assignedById: string | null,
  ) {
    await this.db
      .from('waiter_assignments')
      .update({ is_active: false })
      .eq('table_id', tableId)
      .eq('restaurant_id', restaurantId)
      .eq('is_primary', true);

    if (waiterMemberId) {
      await this.db.from('waiter_assignments').insert({
        restaurant_id: restaurantId,
        table_id: tableId,
        waiter_member_id: waiterMemberId,
        is_primary: true,
        is_active: true,
        assigned_by: assignedById,
      });

      await this.db
        .from('service_requests')
        .update({ assigned_waiter_id: waiterMemberId })
        .eq('table_id', tableId)
        .in('status', ['new', 'accepted', 'in_progress']);
    }
  }

  async upsertMenuItem(
    restaurantId: string,
    input: Partial<Omit<MenuItem, 'id' | 'restaurantId'>> & { id?: string },
  ) {
    const payload = {
      restaurant_id: restaurantId,
      category_id: input.categoryId,
      name: input.name,
      description: input.description,
      price: input.price,
      image_url: input.imageUrl,
      dietary_type: input.dietaryType,
      course_type: input.courseType,
      prep_time_minutes: input.prepTimeMinutes,
      is_available: input.isAvailable,
      is_featured: input.isFeatured,
      is_popular: input.isPopular,
      tags: input.tags,
    };

    const clean = Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
    const query = input.id
      ? this.db
          .from('menu_items')
          .update(clean)
          .eq('id', input.id)
          .eq('restaurant_id', restaurantId)
          .select('*')
          .single()
      : this.db.from('menu_items').insert(clean).select('*').single();

    const { data, error } = await query;
    if (error || !data) throw new ApiError(400, 'MENU_UPSERT_FAILED', error?.message ?? 'Failed');
    return mapMenuItem(data);
  }

  async deleteMenuItem(restaurantId: string, itemId: string) {
    await this.db
      .from('menu_items')
      .delete()
      .eq('id', itemId)
      .eq('restaurant_id', restaurantId);
  }

  async upsertMenuCategory(
    restaurantId: string,
    input: { id?: string; name?: string; defaultCourse?: CourseType; isActive?: boolean },
  ) {
    if (input.id) {
      const { data, error } = await this.db
        .from('menu_categories')
        .update({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.defaultCourse !== undefined ? { default_course: input.defaultCourse } : {}),
          ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
        })
        .eq('id', input.id)
        .eq('restaurant_id', restaurantId)
        .select('*')
        .single();
      if (error || !data) throw new ApiError(400, 'CATEGORY_ERROR', error?.message ?? 'Failed');
      return mapCategory(data);
    }

    const name = input.name?.trim() ?? 'New Section';
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const { data, error } = await this.db
      .from('menu_categories')
      .insert({
        restaurant_id: restaurantId,
        name,
        slug,
        default_course: input.defaultCourse ?? 'main_course',
      })
      .select('*')
      .single();
    if (error || !data) throw new ApiError(400, 'CATEGORY_ERROR', error?.message ?? 'Failed');
    return mapCategory(data);
  }

  async getAnalytics(restaurantId: string): Promise<AnalyticsSnapshot> {
    const [{ data: restRow }, { data: orderRows }, { data: itemRows }] = await Promise.all([
      this.db.from('restaurants').select('is_demo').eq('id', restaurantId).single(),
      this.db
        .from('orders')
        .select('created_at, total_amount, status')
        .eq('restaurant_id', restaurantId)
        .neq('status', 'cancelled'),
      this.db
        .from('order_items')
        .select('item_name_snapshot, quantity, unit_price_snapshot')
        .eq('restaurant_id', restaurantId)
        .neq('status', 'cancelled'),
    ]);

    const dayBuckets = new Map<string, { revenue: number; orders: number }>();
    const hourBuckets = new Map<string, number>();
    for (const o of orderRows ?? []) {
      const dt = new Date(o.created_at);
      const day = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const prev = dayBuckets.get(day) ?? { revenue: 0, orders: 0 };
      dayBuckets.set(day, {
        revenue: roundMoney(prev.revenue + Number(o.total_amount)),
        orders: prev.orders + 1,
      });

      const hour = dt.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      hourBuckets.set(hour, (hourBuckets.get(hour) ?? 0) + 1);
    }

    const popularMap = new Map<string, { count: number; revenue: number }>();
    for (const i of itemRows ?? []) {
      const prev = popularMap.get(i.item_name_snapshot) ?? { count: 0, revenue: 0 };
      popularMap.set(i.item_name_snapshot, {
        count: prev.count + Number(i.quantity),
        revenue: roundMoney(prev.revenue + Number(i.unit_price_snapshot) * Number(i.quantity)),
      });
    }

    return {
      isDemo: Boolean(restRow?.is_demo),
      dailyRevenue: Array.from(dayBuckets.entries()).map(([day, val]) => ({ day, ...val })),
      weeklyRevenue: [],
      popularItems: Array.from(popularMap.entries())
        .map(([name, val]) => ({ name, ...val }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
      peakHours: Array.from(hourBuckets.entries()).map(([hour, orders]) => ({ hour, orders })),
      tableUtilization: [],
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
    const [{ data: restRow }, { data: orderRows }, { data: existingBill }] = await Promise.all([
      this.db.from('restaurants').select('*').eq('id', input.restaurantId).single(),
      this.db
        .from('orders')
        .select('subtotal')
        .eq('table_session_id', input.tableSessionId)
        .neq('status', 'cancelled'),
      this.db
        .from('bills')
        .select('*')
        .eq('table_session_id', input.tableSessionId)
        .maybeSingle(),
    ]);

    const subtotal = roundMoney(
      (orderRows ?? []).reduce((s, o) => s + Number(o.subtotal), 0),
    );
    const discountAmount = input.discountAmount ?? Number(existingBill?.discount_amount ?? 0);
    const breakdown = calculateTaxBreakdown(
      subtotal,
      Number(restRow!.tax_rate_percent),
      Number(restRow!.service_charge_percent),
      discountAmount,
    );

    const { data: billRow, error } = existingBill
      ? await this.db
          .from('bills')
          .update({
            subtotal: breakdown.subtotal,
            tax_amount: breakdown.taxAmount,
            service_charge_amount: breakdown.serviceChargeAmount,
            discount_amount: breakdown.discountAmount,
            discount_reason:
              input.discountReason !== undefined
                ? input.discountReason.trim() || null
                : existingBill.discount_reason,
            final_amount: breakdown.finalAmount,
          })
          .eq('id', existingBill.id)
          .select('*')
          .single()
      : await this.db
          .from('bills')
          .insert({
            restaurant_id: input.restaurantId,
            table_session_id: input.tableSessionId,
            bill_number: `INV-${Date.now().toString().slice(-6)}`,
            subtotal: breakdown.subtotal,
            tax_amount: breakdown.taxAmount,
            service_charge_amount: breakdown.serviceChargeAmount,
            discount_amount: breakdown.discountAmount,
            discount_reason: input.discountReason?.trim() || null,
            final_amount: breakdown.finalAmount,
            status: 'open',
          })
          .select('*')
          .single();

    if (error || !billRow) throw new ApiError(500, 'BILL_ERROR', error?.message ?? 'Failed');
    const { data: payRows } = await this.db.from('payments').select('*').eq('bill_id', billRow.id);
    return { bill: mapBill(billRow), payments: (payRows ?? []).map(mapPayment) };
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
    if (input.method === 'online_gateway') {
      throw new ApiError(400, 'USE_WEBHOOK', 'Online payments require gateway webhook verification');
    }
    const { data: billRow } = await this.db
      .from('bills')
      .select('*')
      .eq('id', input.billId)
      .eq('restaurant_id', input.restaurantId)
      .maybeSingle();
    if (!billRow) throw new ApiError(404, 'BILL_NOT_FOUND', 'Bill not found');

    const nowIso = new Date().toISOString();
    const { data: payRow, error } = await this.db
      .from('payments')
      .insert({
        restaurant_id: input.restaurantId,
        bill_id: billRow.id,
        table_session_id: billRow.table_session_id,
        method: input.method,
        amount: roundMoney(input.amount),
        status: 'verified',
        provider: 'manual_pos',
        provider_reference: input.providerReference?.trim() || null,
        verified_by: input.verifiedByMemberId,
        verified_at: nowIso,
      })
      .select('*')
      .single();

    if (error || !payRow) throw new ApiError(500, 'PAYMENT_ERROR', error?.message ?? 'Failed');

    const { data: allVerified } = await this.db
      .from('payments')
      .select('amount')
      .eq('bill_id', billRow.id)
      .eq('status', 'verified');
    const totalPaid = roundMoney((allVerified ?? []).reduce((s, p) => s + Number(p.amount), 0));
    const nextStatus = totalPaid >= Number(billRow.final_amount) ? 'paid' : 'partially_paid';

    const { data: updatedBill } = await this.db
      .from('bills')
      .update({ status: nextStatus })
      .eq('id', billRow.id)
      .select('*')
      .single();

    await this.logAudit(
      input.restaurantId,
      input.verifiedByName,
      'staff',
      'payment.verified',
      'payment',
      payRow.id,
      { billId: billRow.id, method: input.method, amount: input.amount },
    );
    await this.broadcastSessionEvent(billRow.table_session_id, 'payment.verified', {
      billId: billRow.id,
      status: nextStatus,
    });

    return { bill: mapBill(updatedBill!), payment: mapPayment(payRow) };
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

    const { data: payRow } = await this.db
      .from('payments')
      .insert({
        restaurant_id: input.restaurantId,
        bill_id: bill.id,
        table_session_id: input.tableSessionId,
        method: input.method,
        amount: bill.finalAmount,
        status: 'pending_verification',
        provider: input.method === 'online_gateway' ? 'online_gateway' : 'table_request',
      })
      .select('*')
      .single();

    const { data: updatedBill } = await this.db
      .from('bills')
      .update({ status: 'pending_payment' })
      .eq('id', bill.id)
      .eq('status', 'open')
      .select('*')
      .maybeSingle();

    return {
      bill: updatedBill ? mapBill(updatedBill) : bill,
      payment: mapPayment(payRow!),
    };
  }

  async closeTableSession(input: {
    restaurantId: string;
    tableId: string;
    closedByMemberId: string | null;
    actorName: string;
  }) {
    const { data: session } = await this.db
      .from('table_sessions')
      .select('*')
      .eq('table_id', input.tableId)
      .eq('restaurant_id', input.restaurantId)
      .in('status', ['active', 'billing'])
      .maybeSingle();

    if (session) {
      const [{ count: openOrderCount }, { data: bill }] = await Promise.all([
        this.db
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('table_session_id', session.id)
          .neq('status', 'cancelled'),
        this.db.from('bills').select('status').eq('table_session_id', session.id).maybeSingle(),
      ]);

      if ((openOrderCount ?? 0) > 0 && bill?.status !== 'paid') {
        throw new ApiError(409, 'UNPAID_BILL', 'Table cannot be closed until the bill is paid');
      }

      await this.db
        .from('table_sessions')
        .update({
          status: 'closed',
          closed_at: new Date().toISOString(),
          closed_by: input.closedByMemberId,
        })
        .eq('id', session.id);

      await this.broadcastSessionEvent(session.id, 'table_session.closed', {
        tableId: input.tableId,
      });
    }

    const { data: tableRow } = await this.db
      .from('tables')
      .update({ status: 'available' })
      .eq('id', input.tableId)
      .eq('restaurant_id', input.restaurantId)
      .select('*')
      .single();

    await this.logAudit(
      input.restaurantId,
      input.actorName,
      'manager',
      'table_session.closed',
      'table',
      input.tableId,
    );

    return { table: mapTable(tableRow!), closedSessionId: session?.id ?? null };
  }

  async authenticateAndIngestHardwareEvent(input: {
    deviceUid: string;
    deviceApiKey: string;
    idempotencyKey: string;
    buttonKey: string;
    requestType?: ServiceRequestType;
    quantity?: number;
  }) {
    const { data: device } = await this.db
      .from('table_devices')
      .select('*')
      .eq('device_uid', input.deviceUid)
      .eq('is_active', true)
      .maybeSingle();

    if (!device || device.api_key_hash !== sha256Hex(input.deviceApiKey)) {
      throw new ApiError(401, 'INVALID_DEVICE', 'Hardware device credentials invalid');
    }

    await this.db
      .from('table_devices')
      .update({ last_heartbeat_at: new Date().toISOString() })
      .eq('id', device.id);

    const mapping = (device.button_mapping ?? {}) as Record<string, ServiceRequestType>;
    const mappedType = input.requestType ?? mapping[input.buttonKey] ?? 'call_waiter';
    const { data: session } = await this.db
      .from('table_sessions')
      .select('id')
      .eq('table_id', device.table_id)
      .in('status', ['active', 'billing'])
      .maybeSingle();

    return this.createServiceRequest({
      restaurantId: device.restaurant_id,
      tableId: device.table_id,
      tableSessionId: session?.id ?? null,
      requestType: mappedType,
      quantity: input.quantity,
      notes: `Physical button ${input.buttonKey} (${device.device_uid})`,
      source: 'hardware_button',
      idempotencyKey: input.idempotencyKey,
      hardwareDeviceId: device.id,
    });
  }

  async updateRestaurantSettings(restaurantId: string, patch: Partial<Restaurant>) {
    const { data, error } = await this.db
      .from('restaurants')
      .update({
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.welcomeMessage !== undefined ? { welcome_message: patch.welcomeMessage } : {}),
        ...(patch.receiptHeader !== undefined ? { receipt_header: patch.receiptHeader } : {}),
        ...(patch.taxRatePercent !== undefined ? { tax_rate_percent: patch.taxRatePercent } : {}),
        ...(patch.serviceChargePercent !== undefined
          ? { service_charge_percent: patch.serviceChargePercent }
          : {}),
        ...(patch.gstNumber !== undefined ? { gst_number: patch.gstNumber } : {}),
        ...(patch.logoUrl !== undefined ? { logo_url: patch.logoUrl } : {}),
      })
      .eq('id', restaurantId)
      .select('*')
      .single();

    if (error || !data) throw new ApiError(400, 'UPDATE_FAILED', error?.message ?? 'Failed');
    return mapRestaurant(data);
  }

  async upsertTable(
    restaurantId: string,
    input: { tableNumber: string; label: string; zone: string; capacity: number },
  ) {
    const { data, error } = await this.db
      .from('tables')
      .upsert(
        {
          restaurant_id: restaurantId,
          table_number: input.tableNumber,
          label: input.label,
          zone: input.zone,
          capacity: input.capacity,
          qr_token: `vsc-qr-table-${input.tableNumber}-v1-${crypto.randomBytes(3).toString('hex')}`,
        },
        { onConflict: 'restaurant_id,table_number' },
      )
      .select('*')
      .single();
    if (error || !data) throw new ApiError(400, 'TABLE_ERROR', error?.message ?? 'Failed');
    return mapTable(data);
  }

  async rotateTableQr(restaurantId: string, tableId: string, actorName: string) {
    const { data: current } = await this.db
      .from('tables')
      .select('*')
      .eq('id', tableId)
      .eq('restaurant_id', restaurantId)
      .single();

    const nextVer = Number(current!.qr_version) + 1;
    const { data: updated } = await this.db
      .from('tables')
      .update({
        qr_version: nextVer,
        qr_token: `vsc-qr-table-${current!.table_number}-v${nextVer}-${crypto.randomBytes(4).toString('hex')}`,
      })
      .eq('id', tableId)
      .select('*')
      .single();

    await this.logAudit(restaurantId, actorName, 'admin', 'qr.rotated', 'table', tableId, {
      qrVersion: nextVer,
    });
    return mapTable(updated!);
  }

  async listDevices(restaurantId: string): Promise<TableDevice[]> {
    const { data } = await this.db
      .from('table_devices')
      .select('*, tables(table_number)')
      .eq('restaurant_id', restaurantId);
    return (data ?? []).map((d: any) => ({
      id: d.id,
      restaurantId: d.restaurant_id,
      tableId: d.table_id,
      tableNumber: d.tables?.table_number ?? '??',
      deviceUid: d.device_uid,
      firmwareVersion: d.firmware_version,
      buttonMapping: d.button_mapping ?? {},
      lastHeartbeatAt: d.last_heartbeat_at ?? d.created_at,
      isActive: Boolean(d.is_active),
    }));
  }

  async listAuditLogs(restaurantId: string): Promise<AuditLog[]> {
    const { data } = await this.db
      .from('audit_logs')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(100);
    return (data ?? []).map((row) => ({
      id: row.id,
      restaurantId: row.restaurant_id,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id ?? '',
      metadata: row.metadata ?? {},
      createdAt: row.created_at,
    }));
  }

  async listSuperAdminOverview() {
    const [{ data: restRows }, { data: planRows }] = await Promise.all([
      this.db.from('restaurants').select('*').order('created_at', { ascending: false }),
      this.db.from('subscription_plans').select('*').order('monthly_price_cents'),
    ]);
    return {
      restaurants: (restRows ?? []).map(mapRestaurant),
      plans: (planRows ?? []).map((p: any): SubscriptionPlan => ({
        id: p.id,
        code: p.code,
        name: p.name,
        monthlyPriceCents: Number(p.monthly_price_cents),
        setupFeeCents: Number(p.setup_fee_cents ?? 0),
        maxTables: Number(p.max_tables),
        maxStaff: Number(p.max_staff),
        features: Array.isArray(p.features) ? p.features : [],
        isActive: Boolean(p.is_active),
      })),
    };
  }

  async toggleRestaurantStatus(restaurantId: string) {
    const { data: current } = await this.db
      .from('restaurants')
      .select('status')
      .eq('id', restaurantId)
      .single();
    const nextStatus = current?.status === 'active' ? 'suspended' : 'active';
    const { data: updated } = await this.db
      .from('restaurants')
      .update({ status: nextStatus })
      .eq('id', restaurantId)
      .select('*')
      .single();
    return mapRestaurant(updated!);
  }
}
