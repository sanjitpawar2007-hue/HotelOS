import { supabaseClient } from './supabaseClient';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:4000/api/v1';

export const isDemoPreviewEnabled =
  (import.meta.env.VITE_USE_DEMO_PREVIEW as string | undefined) !== 'false';

const GUEST_TOKEN_STORAGE_KEY = 'smartserve_guest_token';
const GUEST_CHANNEL_STORAGE_KEY = 'smartserve_guest_channel';

export function getStoredGuestToken(): string | null {
  try {
    return window.localStorage.getItem(GUEST_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredGuestSession(token: string, channelTopic: string): void {
  try {
    window.localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, token);
    window.localStorage.setItem(GUEST_CHANNEL_STORAGE_KEY, channelTopic);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getStoredGuestChannel(): string | null {
  try {
    return window.localStorage.getItem(GUEST_CHANNEL_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: 'staff' | 'guest' | 'none' } = {},
): Promise<T> {
  const { auth = 'staff', headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);
  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth === 'staff' && supabaseClient) {
    const { data } = await supabaseClient.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  } else if (auth === 'guest') {
    const guestToken = getStoredGuestToken();
    if (guestToken) {
      headers.set('x-guest-session-token', guestToken);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
  });

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | T
    | null;

  if (!response.ok) {
    const msg =
      (payload && typeof payload === 'object' && 'error' in payload && payload.error?.message) ||
      `Request failed (${response.status})`;
    throw new Error(msg);
  }

  return payload as T;
}
