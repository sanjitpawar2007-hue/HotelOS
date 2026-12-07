import type {
  BillStatus,
  CourseReleaseMode,
  CourseStatus,
  CourseType,
  DietaryType,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RoleCode,
  ServiceRequestSource,
  ServiceRequestStatus,
  ServiceRequestType,
  SubscriptionTier,
  TableSessionStatus,
  TableStatus,
} from '../constants/domain.js';

export interface SubscriptionPlan {
  id: string;
  code: SubscriptionTier;
  name: string;
  monthlyPriceCents: number;
  setupFeeCents: number;
  maxTables: number;
  maxStaff: number;
  features: string[];
  isActive: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  heroImageUrl: string | null;
  welcomeMessage: string;
  receiptHeader?: string;
  currency: string;
  taxRatePercent: number;
  serviceChargePercent: number;
  gstNumber: string | null;
  address: string | null;
  phone: string | null;
  timezone: string;
  status: 'active' | 'suspended' | 'onboarding';
  subscriptionPlanId: string;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'cancelled';
  isDemo: boolean;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  restaurantId: string;
  profileId: string;
  fullName: string;
  email: string;
  phone: string | null;
  roleCode: RoleCode;
  staffCode: string;
  isActive: boolean;
  isOnline: boolean;
  lastSeenAt: string;
  assignedTableIds: string[];
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  tableNumber: string;
  label: string;
  zone: string;
  capacity: number;
  qrToken: string;
  qrVersion: number;
  status: TableStatus;
  posX: number;
  posY: number;
}

export interface TableSession {
  id: string;
  restaurantId: string;
  tableId: string;
  sessionCode: string;
  status: TableSessionStatus;
  openedAt: string;
  closedAt: string | null;
  guestCount: number;
  notes: string | null;
}

export interface GuestSession {
  id: string;
  restaurantId: string;
  tableSessionId: string;
  displayName: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  slug: string;
  defaultCourse: CourseType;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  dietaryType: DietaryType;
  courseType: CourseType;
  prepTimeMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  sortOrder: number;
  tags: string[];
}

export interface OrderItem {
  id: string;
  restaurantId: string;
  orderId: string;
  orderCourseId: string;
  menuItemId: string;
  itemNameSnapshot: string;
  unitPriceSnapshot: number;
  dietaryTypeSnapshot: DietaryType;
  prepTimeSnapshot: number;
  quantity: number;
  specialInstructions: string | null;
  status: OrderItemStatus;
}

export interface OrderCourse {
  id: string;
  restaurantId: string;
  orderId: string;
  courseType: CourseType;
  priorityRank: 1 | 2 | 3;
  status: CourseStatus;
  releaseMode: CourseReleaseMode;
  estimatedPrepMinutes: number;
  estimatedReadyAt: string | null;
  releasedAt: string | null;
  releasedByType: 'system' | 'customer' | 'chef' | 'manager' | null;
  startedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  items: OrderItem[];
}

export interface Order {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableSessionId: string;
  guestSessionId: string | null;
  guestDisplayName: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  estimatedPrepMinutes: number;
  estimatedReadyAt: string;
  specialNotes: string | null;
  createdAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  courses: OrderCourse[];
  placedByRole?: 'guest' | 'waiter';
  cancelledAt?: string | null;
  cancellationReason?: string | null;
}

export interface WaiterAssignment {
  id: string;
  restaurantId: string;
  tableId: string;
  waiterMemberId: string;
  shiftLabel: string;
  isPrimary: boolean;
  isActive: boolean;
}

export interface ServiceRequest {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableSessionId: string | null;
  guestSessionId: string | null;
  requestType: ServiceRequestType;
  quantity: number | null;
  notes: string | null;
  source: ServiceRequestSource;
  isSimulated: boolean;
  assignedWaiterId: string | null;
  assignedWaiterName: string | null;
  status: ServiceRequestStatus;
  createdAt: string;
  acceptedAt: string | null;
  inProgressAt: string | null;
  completedAt: string | null;
}

export interface TableDevice {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  deviceUid: string;
  firmwareVersion: string;
  buttonMapping: Record<string, ServiceRequestType>;
  lastHeartbeatAt: string;
  isActive: boolean;
}

export interface Bill {
  id: string;
  restaurantId: string;
  tableSessionId: string;
  billNumber: string;
  subtotal: number;
  taxAmount: number;
  serviceChargeAmount: number;
  discountAmount: number;
  discountReason: string | null;
  finalAmount: number;
  status: BillStatus;
  createdAt: string;
}

export interface Payment {
  id: string;
  restaurantId: string;
  billId: string;
  tableSessionId: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  provider: string;
  providerReference: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  restaurantId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AnalyticsSnapshot {
  isDemo: boolean;
  dailyRevenue: Array<{ day: string; revenue: number; orders: number }>;
  weeklyRevenue: Array<{ week: string; revenue: number; orders: number }>;
  popularItems: Array<{ name: string; count: number; revenue: number }>;
  peakHours: Array<{ hour: string; orders: number }>;
  tableUtilization: Array<{ zone: string; occupiedRate: number; turnover: number }>;
}
