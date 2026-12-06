import { z } from 'zod';
import {
  COURSE_STATUSES,
  COURSE_TYPES,
  DIETARY_TYPES,
  PAYMENT_METHODS,
  ROLE_CODES,
  SERVICE_REQUEST_STATUSES,
  SERVICE_REQUEST_TYPES,
  TABLE_STATUSES,
} from '../constants/domain.js';

export const resolveQrSchema = z.object({
  qrToken: z.string().min(6).max(128),
  guestName: z.string().trim().min(1).max(40).optional(),
  existingGuestSessionId: z.string().uuid().optional(),
});

export const cartOrderItemInputSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(30),
  specialInstructions: z.string().trim().max(240).optional(),
});

export const placeOrderSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  specialNotes: z.string().trim().max(300).optional(),
  items: z.array(cartOrderItemInputSchema).min(1).max(50),
});

export const createServiceRequestSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  requestType: z.enum(SERVICE_REQUEST_TYPES),
  quantity: z.number().int().min(1).max(20).optional(),
  notes: z.string().trim().max(200).optional(),
});

export const updateCourseStatusSchema = z.object({
  status: z.enum(COURSE_STATUSES),
});

export const updateServiceRequestStatusSchema = z.object({
  status: z.enum(SERVICE_REQUEST_STATUSES),
});

export const upsertMenuItemSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(400),
  price: z.number().min(0).max(100000),
  imageUrl: z.string().trim().min(1),
  dietaryType: z.enum(DIETARY_TYPES),
  courseType: z.enum(COURSE_TYPES),
  prepTimeMinutes: z.number().int().min(1).max(120),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isPopular: z.boolean().default(false),
});

export const upsertTableSchema = z.object({
  tableNumber: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(40),
  zone: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(1).max(24),
  status: z.enum(TABLE_STATUSES).optional(),
});

export const inviteStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().email(),
  phone: z.string().trim().min(7).max(20).optional(),
  roleCode: z.enum(ROLE_CODES.filter((r) => r !== 'super_admin') as [string, ...string[]]),
});

export const verifyManualPaymentSchema = z.object({
  billId: z.string().uuid(),
  method: z.enum(PAYMENT_METHODS),
  amount: z.number().positive(),
  providerReference: z.string().trim().max(120).optional(),
});

export const simulateHardwareButtonSchema = z.object({
  tableId: z.string().uuid(),
  requestType: z.enum(SERVICE_REQUEST_TYPES),
  quantity: z.number().int().min(1).max(10).optional(),
  notes: z.string().trim().max(160).optional(),
});

export const hardwareEventWebhookSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  buttonKey: z.enum(['button_1', 'button_2', 'button_3', 'button_4']),
  requestType: z.enum(SERVICE_REQUEST_TYPES).optional(),
  quantity: z.number().int().min(1).max(10).optional(),
  batteryMv: z.number().int().min(1500).max(5000).optional(),
});
