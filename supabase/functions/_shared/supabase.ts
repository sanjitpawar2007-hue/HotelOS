import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

/** Service-role client: bypasses RLS. Use for all billing writes. */
export function serviceClient(): SupabaseClient {
  return createClient(
    requireEnv('SUPABASE_URL'),
    requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Validate the caller's Supabase session token and return their user id. */
export async function requireUserId(req: Request): Promise<string> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) throw new HttpError(401, 'Missing Authorization bearer token');

  const client = createClient(
    requireEnv('SUPABASE_URL'),
    requireEnv('SUPABASE_ANON_KEY'),
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    },
  );

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session');
  return data.user.id;
}

/**
 * A hotel's billing data belongs to the account that linked it.
 * Billing reads and revenue writes must pass this check.
 */
export async function requireHotelOwner(
  db: SupabaseClient,
  userId: string,
  hotelId: string,
): Promise<void> {
  const { data, error } = await db
    .from('hotel_billing_profiles')
    .select('hotel_id')
    .eq('hotel_id', hotelId)
    .eq('owner_id', userId)
    .maybeSingle();

  if (error) throw new HttpError(500, error.message);
  if (!data) {
    throw new HttpError(
      403,
      'Link this hotel for platform billing first (the signed-in account must be the owner)',
    );
  }
}
