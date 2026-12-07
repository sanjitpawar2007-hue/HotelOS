import type {
  AnalyticsSnapshot,
  AuditLog,
  Bill,
  CourseStatus,
  CourseType,
  GuestSession,
  MenuCategory,
  MenuItem,
  Order,
  OrderItemStatus,
  Payment,
  PaymentMethod,
  Restaurant,
  RestaurantTable,
  RoleCode,
  ServiceRequest,
  ServiceRequestSource,
  ServiceRequestStatus,
  ServiceRequestType,
  StaffMember,
  SubscriptionPlan,
  TableDevice,
  TableSession,
  WaiterAssignment,
} from '@hotelos/shared';
import type { GuestTokenPayload } from '../utils/guestToken.js';

export interface StaffAuthContext {
  userId: string;
  email: string;
  fullName: string;
  isSuperAdmin: boolean;
  memberId: string | null;
  restaurantId: string | null;
  roleCode: RoleCode | null;
  assignedTableIds: string[];
}

export interface CustomerSessionState {
  restaurant: Restaurant;
  table: RestaurantTable;
  tableSession: TableSession;
  guestSessionId: string;
  orders: Array<Order & { isMine: boolean }>;
  serviceRequests: ServiceRequest[];
  bill: Bill | null;
  payments: Payment[];
}

export interface SmartServeStore {
  readonly mode: 'supabase' | 'memory';
  verifyStaffBearerToken(token: string, requestedRestaurantId?: string): Promise<StaffAuthContext>;
  verifyGuestClaims(claims: GuestTokenPayload): Promise<{
    table: RestaurantTable;
    session: TableSession;
    guest: GuestSession;
  }>;

  resolveQr(input: {
    qrToken: string;
    guestName?: string;
    existingGuestSessionId?: string;
  }): Promise<{
    restaurant: Restaurant;
    table: RestaurantTable;
    tableSession: TableSession;
    guestSession: GuestSession;
    guestToken: string;
    channelTopic: string;
  }>;

  getMenu(restaurantId: string): Promise<{
    categories: MenuCategory[];
    items: MenuItem[];
  }>;

  getCustomerSessionState(claims: GuestTokenPayload): Promise<CustomerSessionState>;

  placeOrder(input: {
    restaurantId: string;
    tableId: string;
    tableSessionId: string;
    guestSessionId: string | null;
    guestDisplayName: string;
    placedByRole: 'guest' | 'waiter' | 'manager';
    idempotencyKey: string;
    specialNotes?: string;
    items: Array<{ menuItemId: string; quantity: number; specialInstructions?: string }>;
  }): Promise<{ order: Order; deduplicated: boolean }>;

  releaseCourse(input: {
    restaurantId: string;
    orderId: string;
    courseType: CourseType;
    releasedByType: 'customer' | 'chef' | 'manager';
    restrictToTableSessionId?: string;
  }): Promise<Order>;

  getKitchenQueue(restaurantId: string): Promise<{
    orders: Order[];
    activeServiceRequests: ServiceRequest[];
  }>;

  acceptOrder(restaurantId: string, orderId: string, memberId: string | null): Promise<Order>;
  updateCourseStatus(restaurantId: string, courseId: string, status: CourseStatus): Promise<Order>;
  updateOrderItemStatus(restaurantId: string, itemId: string, status: OrderItemStatus): Promise<Order>;

  getWaiterDashboard(restaurantId: string, waiterMemberId: string): Promise<{
    waiter: StaffMember;
    assignedTables: RestaurantTable[];
    serviceRequests: ServiceRequest[];
    readyCourses: Array<{ orderId: string; orderNumber: string; tableNumber: string; course: Order['courses'][number] }>;
    liveOrders: Order[];
  }>;

  setWaiterOnline(restaurantId: string, memberId: string, isOnline: boolean): Promise<StaffMember>;
  adjustOrderItemQuantity(restaurantId: string, orderId: string, itemId: string, delta: number): Promise<Order>;
  cancelOrder(restaurantId: string, orderId: string, reason: string, actorName: string, actorRole: string): Promise<Order>;

  createServiceRequest(input: {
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
  }): Promise<{ request: ServiceRequest; deduplicated: boolean }>;

  updateServiceRequestStatus(input: {
    restaurantId: string;
    requestId: string;
    status: ServiceRequestStatus;
    actorMemberId: string | null;
    actorRole: RoleCode;
  }): Promise<ServiceRequest>;

  getManagerOverview(restaurantId: string): Promise<{
    restaurant: Restaurant;
    tables: RestaurantTable[];
    tableSessions: TableSession[];
    orders: Order[];
    serviceRequests: ServiceRequest[];
    staff: StaffMember[];
    waiterAssignments: WaiterAssignment[];
    bills: Bill[];
    payments: Payment[];
  }>;

  assignWaiterToTable(
    restaurantId: string,
    tableId: string,
    waiterMemberId: string,
    assignedById: string | null,
  ): Promise<void>;

  upsertMenuItem(
    restaurantId: string,
    input: Partial<Omit<MenuItem, 'id' | 'restaurantId'>> & { id?: string },
  ): Promise<MenuItem>;

  deleteMenuItem(restaurantId: string, itemId: string): Promise<void>;

  upsertMenuCategory(
    restaurantId: string,
    input: { id?: string; name?: string; defaultCourse?: CourseType; isActive?: boolean },
  ): Promise<MenuCategory>;

  getAnalytics(restaurantId: string): Promise<AnalyticsSnapshot>;

  generateSessionBill(input: {
    restaurantId: string;
    tableSessionId: string;
    discountAmount?: number;
    discountReason?: string;
    actorName: string;
    actorRole: string;
  }): Promise<{ bill: Bill; payments: Payment[] }>;

  verifyManualPayment(input: {
    restaurantId: string;
    billId: string;
    method: PaymentMethod;
    amount: number;
    providerReference?: string;
    verifiedByMemberId: string | null;
    verifiedByName: string;
  }): Promise<{ bill: Bill; payment: Payment }>;

  initiateCustomerPayment(input: {
    restaurantId: string;
    tableSessionId: string;
    method: PaymentMethod;
  }): Promise<{ bill: Bill; payment: Payment }>;

  closeTableSession(input: {
    restaurantId: string;
    tableId: string;
    closedByMemberId: string | null;
    actorName: string;
  }): Promise<{ table: RestaurantTable; closedSessionId: string | null }>;

  authenticateAndIngestHardwareEvent(input: {
    deviceUid: string;
    deviceApiKey: string;
    idempotencyKey: string;
    buttonKey: string;
    requestType?: ServiceRequestType;
    quantity?: number;
  }): Promise<{ request: ServiceRequest; deduplicated: boolean }>;

  updateRestaurantSettings(restaurantId: string, patch: Partial<Restaurant>): Promise<Restaurant>;
  upsertTable(
    restaurantId: string,
    input: { tableNumber: string; label: string; zone: string; capacity: number },
  ): Promise<RestaurantTable>;
  rotateTableQr(restaurantId: string, tableId: string, actorName: string): Promise<RestaurantTable>;
  listDevices(restaurantId: string): Promise<TableDevice[]>;
  listAuditLogs(restaurantId: string): Promise<AuditLog[]>;

  listSuperAdminOverview(): Promise<{
    restaurants: Restaurant[];
    plans: SubscriptionPlan[];
  }>;
  toggleRestaurantStatus(restaurantId: string): Promise<Restaurant>;
}
