import crypto from 'node:crypto';
import { apiEnv } from '../config/env.js';

export interface GuestTokenPayload {
  sub: string; // guestSessionId
  sid: string; // tableSessionId
  tid: string; // tableId
  rid: string; // restaurantId
  qrv: number; // qrVersion
  exp: number; // unix epoch seconds
}

function b64UrlEncode(data: string | Buffer): string {
  return Buffer.from(data)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function b64UrlDecode(input: string): string {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/').padEnd(
    input.length + ((4 - (input.length % 4)) % 4),
    '=',
  );
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signGuestToken(
  claims: Omit<GuestTokenPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 12,
): string {
  const header = b64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: GuestTokenPayload = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = b64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', apiEnv.GUEST_SESSION_JWT_SECRET)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${b64UrlEncode(sig)}`;
}

export function verifyGuestToken(token: string): GuestTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  if (!header || !body || !sig) return null;

  const expected = b64UrlEncode(
    crypto
      .createHmac('sha256', apiEnv.GUEST_SESSION_JWT_SECRET)
      .update(`${header}.${body}`)
      .digest(),
  );

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(b64UrlDecode(body)) as GuestTokenPayload;
    if (!parsed.sub || !parsed.sid || !parsed.tid || !parsed.rid) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}
