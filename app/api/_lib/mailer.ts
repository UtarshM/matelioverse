/**
 * Shared email sender for order, quote and account requests.
 * Uses the same Gmail SMTP settings as the login codes:
 *   SMTP_USER (default matelioverse@gmail.com), SMTP_PASS or GMAIL_APP_PASSWORD.
 * Requests go to SALES_EMAIL (default: SMTP_USER).
 */

export const escapeHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function mailConfig() {
  const user = process.env.SMTP_USER || 'matelioverse@gmail.com';
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
  const salesTo = process.env.SALES_EMAIL || user;
  return { user, pass, salesTo, ready: !!pass };
}

export async function sendMail(opts: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  const { user, pass } = mailConfig();
  if (!pass) throw new Error('Email is not configured (SMTP_PASS missing)');
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
  await transporter.sendMail({ from: `"Matelioverse" <${user}>`, ...opts });
}

/** Very small spam guard: field length caps and a hidden honeypot field. */
export function cleanText(v: unknown, max = 200) {
  return String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

export const isPhone = (v: string) => /^[6-9]\d{9}$/.test(v);
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
