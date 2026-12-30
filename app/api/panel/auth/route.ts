import { NextResponse } from 'next/server';
import { checkLoginCode, clearSessionCookie, createLoginCode, findStaff, handle, HttpError, isAuthConfigured, sessionCookie } from '@/lib/panel/auth';
import { escapeHtml, isEmail, mailConfig, sendMail } from '@/app/api/_lib/mailer';

/** Staff sign-in: { action: 'send' | 'verify' | 'logout' }. */
export const POST = handle(async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const action = body?.action;

  if (action === 'logout') {
    const res = NextResponse.json({ success: true });
    res.cookies.set(clearSessionCookie());
    return res;
  }

  if (!isAuthConfigured()) throw new HttpError(503, 'Staff sign-in is not set up yet (OTP_SECRET missing).');
  const email = String(body?.email || '').trim().toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email address.');

  if (action === 'send') {
    const staff = await findStaff(email);
    // Same answer whether or not the email is staff, so the list of staff can't be guessed.
    const { code, token } = createLoginCode(email);
    if (staff) {
      if (mailConfig().ready) {
        await sendMail({
          to: email,
          subject: `${code} is your Matelio staff sign-in code`,
          html: `<p>Hi ${escapeHtml(staff.name)},</p><p>Your Matelio ${staff.role === 'admin' ? 'Admin' : 'Hub'} panel sign-in code is:</p><p style="font-size:28px;font-weight:800;letter-spacing:4px">${code}</p><p>It expires in 10 minutes. If you did not ask for it, ignore this email.</p>`,
          text: `Your Matelio staff sign-in code is ${code}. It expires in 10 minutes.`,
        });
      } else if (process.env.NODE_ENV === 'production') {
        throw new HttpError(503, 'Email is not set up yet (SMTP_PASS missing), so codes cannot be sent.');
      } else {
        console.log(`[panel] Sign-in code for ${email}: ${code}`);
        return NextResponse.json({ success: true, token, devCode: code, message: 'Email is not set up on this computer, so the code is shown here.' });
      }
    }
    return NextResponse.json({ success: true, token, message: `If ${email} is a staff account, a code is on its way.` });
  }

  if (action === 'verify') {
    const code = String(body?.code || '').trim();
    if (!checkLoginCode(email, code, String(body?.token || ''))) throw new HttpError(401, 'Wrong or expired code.');
    const staff = await findStaff(email);
    if (!staff) throw new HttpError(403, 'This email is not a Matelio staff account.');
    const res = NextResponse.json({ success: true, staff: { email: staff.email, name: staff.name, role: staff.role, hub_id: staff.hub_id } });
    res.cookies.set(sessionCookie(staff));
    return res;
  }

  throw new HttpError(400, 'Unknown action.');
});
