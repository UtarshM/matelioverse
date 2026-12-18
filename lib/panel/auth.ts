/**
 * Staff sign-in for the Admin and Hub panels.
 * A 6-digit code is emailed (same Gmail SMTP as customer login codes); after it is
 * checked, a signed, http-only session cookie is set for 12 hours.
 *
 * The first staff come from environment variables, so the owner can sign in
 * before any staff exist in the database:
 *   PANEL_ADMIN_EMAIL   head office admin
 *   PANEL_HUB_EMAIL     hub staff member
 *   PANEL_HUB_ID        that person's hub (default: ahmedabad)
 * More staff are added in Admin → Staff.
 */
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { isDbReady, select, selectOne } from './db';
import type { Staff, StaffRole } from './constants';

const COOKIE = 'mt_staff';
const SESSION_MS = 12 * 60 * 60 * 1000;
const CODE_MS = 10 * 60 * 1000;

function secret(): string {
  const s = process.env.OTP_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV !== 'production') return 'local-dev-only-panel-secret-change-me';
  throw new Error('OTP_SECRET is not configured');
}

export const isAuthConfigured = () => {
  try {
    secret();
    return true;
  } catch {
    return false;
  }
};

const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url');

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function pack(obj: unknown) {
  const payload = Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function unpack<T>(token?: string | null): T | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()) as T;
  } catch {
    return null;
  }
}

/** Staff defined by environment variables (always active). */
function envStaff(): Staff[] {
  const out: Staff[] = [];
  const admin = process.env.PANEL_ADMIN_EMAIL?.trim().toLowerCase();
  const hub = process.env.PANEL_HUB_EMAIL?.trim().toLowerCase();
  if (admin) out.push({ email: admin, name: 'Admin', role: 'admin', hub_id: null, active: true });
  if (hub) out.push({ email: hub, name: 'Hub staff', role: 'hub', hub_id: process.env.PANEL_HUB_ID || 'ahmedabad', active: true });
  if (!out.length && process.env.NODE_ENV !== 'production') {
    // Local trial accounts so the panels can be opened on a laptop.
    out.push({ email: 'admin@matelio.local', name: 'Local admin', role: 'admin', hub_id: null, active: true });
    out.push({ email: 'hub@matelio.local', name: 'Local hub staff', role: 'hub', hub_id: 'ahmedabad', active: true });
  }
  return out;
}

export async function findStaff(email: string): Promise<Staff | null> {
  const e = email.trim().toLowerCase();
  if (isDbReady()) {
    try {
      const row = await selectOne<Staff>('staff', { email: e });
      if (row) return row.active ? row : null;
    } catch (err) {
      console.error('Staff lookup failed:', err);
    }
  }
  return envStaff().find((s) => s.email === e) || null;
}

export async function listStaff(): Promise<(Staff & { fromEnv?: boolean })[]> {
  const fromDb = isDbReady() ? await select<Staff>('staff', { order: { column: 'created_at', ascending: true } }) : [];
  const env = envStaff()
    .filter((s) => !fromDb.some((d) => d.email === s.email))
    .map((s) => ({ ...s, fromEnv: true }));
  return [...env, ...fromDb];
}

// ── One-time codes ──

export function createLoginCode(email: string) {
  const code = String(randomInt(100000, 1000000));
  const x = Date.now() + CODE_MS;
  const token = pack({ e: email, x, h: sign(`${email}|${code}|${x}`) });
  return { code, token };
}

export function checkLoginCode(email: string, code: string, token: string) {
  if (!/^\d{6}$/.test(code)) return false;
  const data = unpack<{ e: string; x: number; h: string }>(token);
  if (!data || data.e !== email || Date.now() > data.x) return false;
  return safeEqual(data.h, sign(`${email}|${code}|${data.x}`));
}

// ── Sessions ──

export interface Session {
  email: string;
  name: string;
  role: StaffRole;
  hub_id: string | null;
}

export function sessionCookie(staff: Staff) {
  const value = pack({ e: staff.email, n: staff.name, r: staff.role, h: staff.hub_id, x: Date.now() + SESSION_MS });
  return {
    name: COOKIE,
    value,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MS / 1000,
  };
}

export const clearSessionCookie = () => ({ name: COOKIE, value: '', path: '/', maxAge: 0 });

export async function getSession(): Promise<Session | null> {
  if (!isAuthConfigured()) return null;
  const data = unpack<{ e: string; n: string; r: StaffRole; h: string | null; x: number }>(cookies().get(COOKIE)?.value);
  if (!data || Date.now() > data.x) return null;
  // Re-check the staff record so removed staff lose access straight away.
  const staff = await findStaff(data.e);
  if (!staff) return null;
  return { email: staff.email, name: staff.name, role: staff.role, hub_id: staff.hub_id };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Throws a 401/403 unless signed in (and an admin, when asked). */
export async function requireStaff(role?: StaffRole): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, 'Please sign in.');
  if (role === 'admin' && s.role !== 'admin') throw new HttpError(403, 'Only head office admins can do this.');
  return s;
}

/** Hub staff only see their own hub; admins can pick any (or all). */
export function scopeHub(s: Session, requested?: string | null): string | null {
  if (s.role === 'hub') return s.hub_id || '__none__';
  return requested && requested !== 'all' ? requested : null;
}

/** For changes: hub staff may only act on their own hub, and are told so instead of silently redirected. */
export function writableHub(s: Session, requested?: string | null): string | null {
  if (s.role === 'hub') {
    if (requested && requested !== s.hub_id) throw new HttpError(403, 'You can only change your own hub.');
    return s.hub_id;
  }
  return requested || null;
}

/** Wraps a route handler: turns thrown errors into JSON responses. */
export function handle<A extends any[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err: any) {
      if (err instanceof HttpError) return NextResponse.json({ success: false, message: err.message }, { status: err.status });
      console.error('Panel API error:', err);
      return NextResponse.json({ success: false, message: err?.message || 'Something went wrong.' }, { status: 500 });
    }
  };
}
