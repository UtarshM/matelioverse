import { NextResponse } from 'next/server';
import { cleanText, escapeHtml, isEmail, isPhone, mailConfig, sendMail } from '../../_lib/mailer';
import { insert, isDbReady, newId } from '@/lib/panel/db';

/**
 * Account deletion request (Google Play requirement).
 * Account data currently lives on the user's phone plus the order/quote emails we
 * received; this request tells the team to delete those records within 30 days.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.website) return NextResponse.json({ success: true });

    const email = cleanText(body?.email, 120).toLowerCase();
    const phone = cleanText(body?.phone, 10).replace(/\D/g, '');
    const reason = cleanText(body?.reason, 500);
    const source = cleanText(body?.source, 20) || 'web';

    if (!isEmail(email) && !isPhone(phone)) {
      return NextResponse.json(
        { success: false, message: 'Please enter the email or mobile number on your account.' },
        { status: 400 }
      );
    }
    const when = new Date().toISOString();
    let saved = false;
    if (isDbReady()) {
      try {
        await insert('requests', { id: newId('DEL'), at: when, type: 'deletion', email: email || null, phone: phone || null, reason: reason || null, source, status: 'open' });
        saved = true;
      } catch (e) {
        console.error('Could not save deletion request:', e);
      }
    }
    if (!mailConfig().ready) {
      if (saved) return NextResponse.json({ success: true });
      return NextResponse.json(
        { success: false, message: 'Please email hello@matelioverse.com to delete your account.' },
        { status: 503 }
      );
    }

    await sendMail({
      to: mailConfig().salesTo,
      subject: `Account deletion request – ${email || phone}`,
      html: `<h2>Account deletion request</h2>
        <p>Email: ${escapeHtml(email || '-')}<br>Mobile: ${escapeHtml(phone || '-')}<br>From: ${escapeHtml(source)}<br>Received: ${when}</p>
        ${reason ? `<p>Reason: ${escapeHtml(reason)}</p>` : ''}
        <p><b>Action:</b> delete this person's orders, quotes and contact records within 30 days
        (keep only invoices you must retain by law) and reply to confirm.</p>`,
      text: `Account deletion request\nEmail: ${email}\nMobile: ${phone}\nFrom: ${source}\nReceived: ${when}\nReason: ${reason}\nDelete within 30 days.`,
    });

    if (isEmail(email)) {
      await sendMail({
        to: email,
        subject: 'We received your account deletion request',
        html: `<p>We received your request to delete your Matelioverse account. We will delete your data within 30 days, except invoice records we must keep by law, and email you when it is done.</p>`,
        text: 'We received your request to delete your Matelioverse account. We will delete your data within 30 days and email you when it is done.',
      }).catch(() => {});
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Account delete API error:', error);
    return NextResponse.json({ success: false, message: 'Could not send the request. Please try again.' }, { status: 500 });
  }
}
