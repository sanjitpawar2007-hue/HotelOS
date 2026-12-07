import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  GUEST_SESSION_JWT_SECRET: z
    .string()
    .min(16)
    .default('dev-smartserve-guest-secret-change-in-production'),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

export const apiEnv = envSchema.parse(process.env);

export const isSupabaseConfigured = Boolean(
  apiEnv.SUPABASE_URL &&
    apiEnv.SUPABASE_ANON_KEY &&
    apiEnv.SUPABASE_SERVICE_ROLE_KEY &&
    !apiEnv.SUPABASE_URL.includes('your_supabase'),
);
