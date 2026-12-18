import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { cleanText, escapeHtml, isEmail, isPhone, mailConfig, sendMail } from '../_lib/mailer';
import { insert, isDbReady } from '@/lib/panel/db';
import { sheetQuote } from '@/lib/panel/sheets';

/** BOQ / bulk quote request from the app or website. Saved for Admin → Quotes, copied to the sheet and emailed to the sales desk. */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.website) return NextResponse.json({ success: true, quoteId: 'RFQ-000000' }); // honeypot

    const name = cleanText(body?.name, 80);
    const phone = cleanText(body?.phone, 10).replace(/\D/g, '');
    const email = cleanText(body?.email, 120).toLowerCase();
    const company = cleanText(body?.company, 120);
    const city = cleanText(body?.city, 60);
    const projectName = cleanText(body?.projectName, 120);
    const notes = cleanText(body?.notes, 2000);
    const items = (Array.isArray(body?.items) ? body.items.slice(0, 100) : [])
      .map((i: any) => ({
        material: cleanText(i?.material ?? i?.name, 160),
        quantity: cleanText(i?.quantity ?? i?.qty, 20),
        unit: cleanText(i?.unit, 20),
      }))
      .filter((i: { material: string }) => i.material);

    if (!name || !isPhone(phone) || (email && !isEmail(email)) || (items.length === 0 && notes.length < 5)) {
      return NextResponse.json(
        { success: false, message: 'Please add your name, a valid 10-digit mobile number and at least one material.' },
        { status: 400 }
      );
    }
    if (!mailConfig().ready && !isDbReady()) {
      return NextResponse.json(
        { success: false, message: 'Quote requests are temporarily unavailable. Please call +91 98249 39888.' },
        { status: 503 }
      );
    }

    const quoteId = `RFQ-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randomInt(1000, 10000)}`;
    const quote = {
      id: quoteId,
      created_at: new Date().toISOString(),
      status: 'new',
      name,
      phone,
      email: email || null,
      company: company || null,
      city: city || null,
      project: projectName || null,
      items,
      notes: notes || null,
      quoted_total: null,
      staff_note: null,
      order_id: null,
    };
    let saved = false;
    if (isDbReady()) {
      try {
        await insert('quotes', quote);
        saved = true;
        sheetQuote(quote);
      } catch (e) {
        console.error('Could not save quote:', e);
        if (!mailConfig().ready) throw e;
      }
    }
    const rowsHtml = items
      .map((i: any) => `<tr><td>${escapeHtml(i.material)}</td><td>${escapeHtml(i.quantity)} ${escapeHtml(i.unit)}</td></tr>`)
      .join('');
    const rowsText = items.map((i: any) => `- ${i.material}: ${i.quantity} ${i.unit}`).join('\n');

    const salesMail = !mailConfig().ready ? null : sendMail({
      to: mailConfig().salesTo,
      replyTo: email || undefined,
      subject: `BOQ quote request ${quoteId} – ${projectName || company || name}`,
      html: `<h2>Quote request ${quoteId}</h2>
        <p><b>${escapeHtml(name)}</b> · +91 ${escapeHtml(phone)}${email ? ` · ${escapeHtml(email)}` : ''}<br>
        ${escapeHtml(company)} ${city ? `· ${escapeHtml(city)}` : ''}<br>Project: ${escapeHtml(projectName || '-')}</p>
        ${items.length ? `<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse"><tr><th>Material</th><th>Quantity</th></tr>${rowsHtml}</table>` : ''}
        ${notes ? `<p><b>Notes:</b><br>${escapeHtml(notes).replace(/\n/g, '<br>')}</p>` : ''}`,
      text: `Quote request ${quoteId}\n${name} +91 ${phone} ${email}\n${company} ${city}\nProject: ${projectName}\n\n${rowsText}\n\nNotes: ${notes}`,
    });
    // Once the quote is saved, a failed email must not fail the request.
    if (salesMail && saved) await salesMail.catch((e) => console.error('Quote email failed:', e));
    else if (salesMail) await salesMail;

    return NextResponse.json({ success: true, quoteId });
  } catch (error) {
    console.error('RFQ API error:', error);
    return NextResponse.json({ success: false, message: 'Could not send the request. Please try again.' }, { status: 500 });
  }
}
