import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { createOtpToken, isOtpConfigured, isReviewerLogin } from '../otpToken';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Matelioverse B2B Auth - OTP Email Dispatcher
 * Sends verification emails from matelioverse@gmail.com
 * Powered by BuildItIndia Network
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const name = String(body?.name || '').slice(0, 60);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: 'A valid business email address is required.' },
        { status: 400 }
      );
    }

    // Play Store reviewer account: no email is sent; verify-otp accepts REVIEW_OTP.
    if (isReviewerLogin(email)) {
      return NextResponse.json({ success: true, message: `Verification code sent to ${email}`, token: '' });
    }

    const senderEmail = process.env.SMTP_USER || 'matelioverse@gmail.com';
    const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;

    if (!smtpPass || !isOtpConfigured()) {
      console.error('OTP login is not configured: set SMTP_PASS (or GMAIL_APP_PASSWORD) and OTP_SECRET.');
      return NextResponse.json(
        { success: false, message: 'Email sign-in is temporarily unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    // Generate secure 6-digit OTP
    const otp = randomInt(100000, 1000000).toString();
    const { token, expiresAt } = createOtpToken(email, otp);

    const recipientName = escapeHtml(name || 'Partner');

    // HTML Email Template with "Backed by builditindia.com" footer
    const htmlEmail = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Matelioverse Verification Code</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; color: #0F172A; }
          .container { max-width: 520px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
          .header { background: #0F172A; padding: 28px 32px; text-align: center; }
          .logo { font-size: 24px; font-weight: 900; color: #FFFFFF; letter-spacing: -0.5px; }
          .logo span { color: #FF5200; }
          .badge { display: inline-block; background: #FF5200; color: #FFFFFF; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 4px; text-transform: uppercase; margin-top: 6px; }
          .content { padding: 36px 32px; }
          .greeting { font-size: 18px; font-weight: 700; color: #0F172A; margin-bottom: 8px; }
          .text { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
          .otp-container { background: #FFF7ED; border: 2px dashed #FF5200; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px; }
          .otp-label { font-size: 11px; font-weight: 800; color: #FF5200; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px; }
          .otp-code { font-size: 36px; font-weight: 900; color: #0F172A; letter-spacing: 8px; font-family: monospace; }
          .expiry { font-size: 12px; color: #94A3B8; margin-top: 8px; }
          .footer { background: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 24px 32px; text-align: center; }
          .backed-by { font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 4px; }
          .backed-by a { color: #0C831F; text-decoration: none; font-weight: 800; }
          .footer-sub { font-size: 11px; color: #64748B; line-height: 1.5; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">MATELIO<span>VERSE</span></div>
            <div class="badge">Direct Wholesale Infrastructure</div>
          </div>
          <div class="content">
            <div class="greeting">Hello, ${recipientName}</div>
            <div class="text">
              Use the single-use verification code below to securely sign in to your Matelioverse B2B Procurement account.
            </div>
            <div class="otp-container">
              <div class="otp-label">One-Time Password (OTP)</div>
              <div class="otp-code">${otp}</div>
              <div class="expiry">Valid for 10 minutes · Do not share this code with anyone.</div>
            </div>
            <div class="text" style="font-size: 12px; color: #94A3B8; margin-bottom: 0;">
              If you did not request this login code, you can safely ignore this email.
            </div>
          </div>
          <div class="footer">
            <div class="backed-by">
              Matelioverse is backed by <a href="https://builditindia.com" target="_blank">builditindia.com</a>
            </div>
            <div class="footer-sub">
              India's Premier Construction &amp; Infrastructure Supply Network.<br />
              Direct 15-90 min site deliveries across <strong>Ahmedabad &amp; Gandhinagar</strong>.<br />
              Official dispatch by matelioverse@gmail.com
            </div>
          </div>
        </div>
      </body>
    </html>
    `;

    {
      try {
        const nodemailer = await import('nodemailer');
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true, // SSL
          auth: {
            user: senderEmail,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from: `"Matelioverse Auth" <${senderEmail}>`,
          to: email,
          subject: `${otp} is your Matelioverse verification code`,
          text: `Your Matelioverse login verification code is: ${otp}. Valid for 10 minutes. Matelioverse is backed by builditindia.com. Direct 15-90 min site deliveries across Ahmedabad and Gandhinagar.`,
          html: htmlEmail,
        });

        // The code itself is never returned: only the signed token verify-otp needs.
        return NextResponse.json({
          success: true,
          message: `Verification code sent to ${email}`,
          token,
          expiresAt,
        });
      } catch (mailError: any) {
        console.error('SMTP Mail Dispatch Error:', mailError);
        return NextResponse.json(
          { success: false, message: 'Could not send the verification email. Please try again.' },
          { status: 502 }
        );
      }
    }
  } catch (error: any) {
    console.error('OTP API Error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to send verification code' },
      { status: 500 }
    );
  }
}
