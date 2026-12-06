export const ROLE_CODES = [
  'super_admin',
  'hotel_admin',
  'restaurant_admin',
  'manager',
  'chef',
  'waiter',
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

export const COURSE_TYPES = ['starters', 'main_course', 'desserts'] as const;
export type CourseType = (typeof COURSE_TYPES)[number];

export const COURSE_METADATA: Record<
  CourseType,
  { label: string; shortLabel: string; priorityRank: 1 | 2 | 3; description: string }
> = {
  starters: {
    label: 'Starters',
    shortLabel: 'Starter',
    priorityRank: 1,
    description: 'Prepared first with kitchen priority to begin the dining experience.',
  },
  main_course: {
    label: 'Main Course',
    shortLabel: 'Main',
    priorityRank: 2,
    description: 'Paced after starters unless released early by guest or chef.',
  },
  desserts: {
    label: 'Desserts',
    shortLabel: 'Dessert',
    priorityRank: 3,
    description: 'Held until main course completion or requested on demand.',
  },
};

export const COURSE_STATUSES = [
  'pending',
  'held',
  'released',
  'preparing',
  'ready',
  'served',
  'cancelled',
] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const COURSE_RELEASE_MODES = [
  'immediate',
  'hold_until_previous_ready',
  'customer_requested',
  'manual_chef',
] as const;
export type CourseReleaseMode = (typeof COURSE_RELEASE_MODES)[number];

export const ORDER_STATUSES = [
  'received',
  'accepted',
  'preparing',
  'partially_ready',
  'ready',
  'served',
  'completed',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_ITEM_STATUSES = [
  'pending',
  'preparing',
  'ready',
  'served',
  'cancelled',
] as const;
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

export const TABLE_STATUSES = [
  'available',
  'occupied',
  'reserved',
  'cleaning',
  'inactive',
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const TABLE_SESSION_STATUSES = [
  'active',
  'billing',
  'closed',
  'expired',
] as const;
export type TableSessionStatus = (typeof TABLE_SESSION_STATUSES)[number];

export const DIETARY_TYPES = ['veg', 'non_veg', 'vegan', 'egg'] as const;
export type DietaryType = (typeof DIETARY_TYPES)[number];

export const SERVICE_REQUEST_TYPES = [
  'water',
  'extra_roti',
  'papad',
  'call_waiter',
  'other',
] as const;
export type ServiceRequestType = (typeof SERVICE_REQUEST_TYPES)[number];

export const SERVICE_REQUEST_LABELS: Record<ServiceRequestType, string> = {
  water: 'Fresh Water',
  extra_roti: 'Extra Roti',
  papad: 'Roasted Papad',
  call_waiter: 'Call Waiter',
  other: 'Table Assistance',
};

export const SERVICE_REQUEST_STATUSES = [
  'new',
  'accepted',
  'in_progress',
  'completed',
  'cancelled',
] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const SERVICE_REQUEST_SOURCES = [
  'customer_app',
  'hardware_button',
  'hardware_simulation',
  'manager',
] as const;
export type ServiceRequestSource = (typeof SERVICE_REQUEST_SOURCES)[number];

export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'online_gateway'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'initiated',
  'pending_verification',
  'verified',
  'failed',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const BILL_STATUSES = [
  'open',
  'pending_payment',
  'partially_paid',
  'paid',
  'void',
] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

export const SUBSCRIPTION_TIERS = ['starter', 'growth', 'enterprise'] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const DEFAULT_CATEGORY_NAMES = [
  'Starters',
  'Main Course',
  'Indian',
  'Chinese',
  'South Indian',
  'Beverages',
  'Desserts',
] as const;
