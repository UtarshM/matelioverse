import { NextResponse } from 'next/server';
import { isReviewerLogin, verifyOtpToken } from '../otpToken';

/** Checks a 6-digit email code against the token returned by /api/auth/send-otp. */
export async function POST(request: Request) {
  try {
    const { email, otp, token } = await request.json();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').trim();

    const valid =
      isReviewerLogin(cleanEmail, cleanOtp) ||
      verifyOtpToken(cleanEmail, cleanOtp, String(token || ''));

    if (!valid) {
      return NextResponse.json(
        { success: false, message: 'Invalid or expired verification code.' },
        { status: 401 }
      );
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, message: 'Bad request.' }, { status: 400 });
  }
}
