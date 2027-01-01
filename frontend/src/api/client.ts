import { z } from 'zod';
import { errorBody } from './schemas';

export const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'slotwise.token';
let token: string | null = globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
export const getToken = () => token;
export function setToken(next: string | null) {
  token = next;
  if (next) localStorage.setItem(TOKEN_KEY, next);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

const rule: Record<string, string> = {
  maxAdvanceDays: 'That day is too far ahead to book yet.',
  maxActivePerUser: 'You already hold the most bookings allowed. Cancel one to book another.',
  maxMinutesPerDay: 'That is over your daily time limit for this.',
  outsideHours: 'That time is outside opening hours.',
  inPast: 'That time has already started.',
  twoPlacesAtOnce: 'You already have a booking at this time. Cancel that one first.',
  notOnSlotBoundary: 'That time does not match a slot.',
};
const friendly: Record<string, string> = {
  NETWORK: 'Cannot reach Slotwise. Check your connection and try again.',
  BAD_RESPONSE: 'Slotwise sent something unexpected. Please try again.',
  SLOT_TAKEN: 'Someone booked this first.',
  SLOT_BLOCKED: 'This time is blocked by the office.',
  SUSPENDED: 'Booking is paused on your account for now.',
  INVALID_CREDENTIALS: 'That email or password is not right.',
  RATE_LIMITED: 'Too many tries. Wait a few minutes, then try again.',
  EMAIL_DOMAIN_NOT_ALLOWED: 'Use your campus email address.',
  EMAIL_TAKEN: 'That email already has an account. Sign in instead.',
  EMAIL_NOT_VERIFIED: 'Enter the code we sent to your campus email first.',
  EMAIL_CODE_INVALID: 'That code is wrong or too old. Ask for a new one.',
  OFFER_EXPIRED: 'Offer passed to the next person.',
  NOT_OFFERED: 'There is no offer to accept right now.',
  SLOT_FREE: 'This slot is free now. Book it instead.',
  ALREADY_WAITING: 'You are already on this waitlist.',
  CHECKIN_CODE_INVALID: 'That code does not match. Look at the sheet at the venue.',
  CHECKIN_NOT_OPEN: 'Check in has not opened yet.',
  CHECKIN_CLOSED: 'Check in has closed for this booking.',
  NOT_CANCELLABLE: 'This booking can no longer be cancelled.',
};

export function messageFor(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  if (error.code === 'RULE_VIOLATION') {
    const name = (error.details as { rule?: string } | undefined)?.rule;
    return rule[name ?? ''] ?? error.message;
  }
  if (error.code === 'EMAIL_DOMAIN_NOT_ALLOWED') {
    const allowed = (error.details as { allowedDomains?: string[] } | undefined)?.allowedDomains;
    if (allowed?.length)
      return `Use your campus email. It ends in ${allowed.map((d) => `@${d}`).join(' or ')}.`;
  }
  return friendly[error.code] ?? error.message;
}

/** Listeners learn whether the last request reached the server. */
export const network = {
  down: false,
  listeners: new Set<() => void>(),
  set(down: boolean) {
    if (down === this.down) return;
    this.down = down;
    this.listeners.forEach((l) => l());
  },
};

interface Options {
  method?: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
}

export async function api<S extends z.ZodType>(
  path: string,
  schema: S,
  { method, body, idempotencyKey }: Options = {},
): Promise<z.infer<S>> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      method: method ?? 'GET',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    network.set(true);
    throw new ApiError(0, 'NETWORK', friendly.NETWORK!);
  }
  network.set(false);
  const data: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorBody.safeParse(data);
    const e = parsed.success
      ? parsed.data.error
      : { code: 'BAD_RESPONSE', message: '', details: {} };
    throw new ApiError(response.status, e.code, e.message || friendly.BAD_RESPONSE!, e.details);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    console.error('Response did not match API.md', path, result.error);
    throw new ApiError(response.status, 'BAD_RESPONSE', friendly.BAD_RESPONSE!);
  }
  return result.data;
}
