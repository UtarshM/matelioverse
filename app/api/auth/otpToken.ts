import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Stateless OTP tokens.
 * send-otp emails the code and returns a signed token that binds (email, code, expiry)
 * without revealing the code. verify-otp checks the code against that token.
 * Needs OTP_SECRET (any long random string) in the server environment.
 */

const OTP_TTL_MS = 10 * 60 * 1000;

function secret(): string | null {
  const s = process.env.OTP_SECRET;
  return s && s.length >= 16 ? s : null;
}

function hmac(key: string, data: string): string {
  return createHmac('sha256', key).update(data).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function isOtpConfigured(): boolean {
  return secret() !== null;
}

export function createOtpToken(email: string, otp: string): { token: string; expiresAt: number } {
  const key = secret();
  if (!key) throw new Error('OTP_SECRET is not configured');
  const expiresAt = Date.now() + OTP_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ e: email, x: expiresAt, h: hmac(key, `${email}|${otp}|${expiresAt}`) })
  ).toString('base64url');
  return { token: `${payload}.${hmac(key, payload)}`, expiresAt };
}

export function verifyOtpToken(email: string, otp: string, token: string): boolean {
  const key = secret();
  if (!key || !token || !/^\d{6}$/.test(otp)) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(key, payload))) return false;
  try {
    const { e, x, h } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (e !== email || typeof x !== 'number' || Date.now() > x) return false;
    return safeEqual(h, hmac(key, `${email}|${otp}|${x}`));
  } catch {
    return false;
  }
}

/** Optional fixed login for the Google Play reviewer, set only in server env vars. */
export function isReviewerLogin(email: string, otp?: string): boolean {
  const reviewerEmail = process.env.REVIEW_EMAIL?.trim().toLowerCase();
  const reviewerOtp = process.env.REVIEW_OTP;
  if (!reviewerEmail || !reviewerOtp || email !== reviewerEmail) return false;
  return otp === undefined ? true : safeEqual(otp, reviewerOtp);
}
