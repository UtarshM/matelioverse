import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { PRODUCTS } from '@/data/products';
import { cleanText, escapeHtml, isEmail, isPhone, mailConfig, sendMail } from '../_lib/mailer';

const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));
const PAYMENT_LABELS: Record<string, string> = {
  cod: 'Cash on delivery',
  upi: 'UPI on delivery',
};

/**
 * Places an order request. Prices are taken from the catalogue on the server,
 * never from the app. The order is emailed to the sales desk, who confirm by phone.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body?.website) return NextResponse.json({ success: true, orderId: 'MAT-000000' }); // honeypot

    const name = cleanText(body?.customer?.name, 80);
    const phone = cleanText(body?.customer?.phone, 10).replace(/\D/g, '');
    const email = cleanText(body?.customer?.email, 120).toLowerCase();
    const businessName = cleanText(body?.customer?.businessName, 120);
    const gstin = cleanText(body?.customer?.gstin, 15).toUpperCase();
    const address = cleanText(body?.address, 400);
    const hub = cleanText(body?.hub, 60);
    const payment = PAYMENT_LABELS[cleanText(body?.paymentMethod, 10)] ? cleanText(body?.paymentMethod, 10) : 'cod';

    if (!name || !isPhone(phone) || (email && !isEmail(email)) || address.length < 10) {
      return NextResponse.json(
        { success: false, message: 'Please enter your name, a valid 10-digit mobile number and the full site address.' },
        { status: 400 }
      );
    }

    const rawItems: any[] = Array.isArray(body?.items) ? body.items.slice(0, 60) : [];
    const lines = rawItems
      .map((i) => {
        const p = PRODUCT_BY_ID.get(String(i?.id || ''));
        const qty = Math.min(Math.max(parseInt(i?.quantity, 10) || 0, 0), 10000);
        return p && qty > 0 ? { p, qty, lineTotal: p.sellingPrice * qty } : null;
      })
      .filter(Boolean) as { p: (typeof PRODUCTS)[number]; qty: number; lineTotal: number }[];

    if (lines.length === 0) {
      return NextResponse.json({ success: false, message: 'Your cart is empty or has items we no longer sell.' }, { status: 400 });
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const deliveryFee = subtotal >= 499 ? 0 : 49;
    const handlingFee = 9;
    const total = subtotal + deliveryFee + handlingFee;

    if (!mailConfig().ready) {
      console.error('Order received but email is not configured (SMTP_PASS).');
      return NextResponse.json(
        { success: false, message: 'Online ordering is temporarily unavailable. Please call +91 98249 39888 to order.' },
        { status: 503 }
      );
    }

    const orderId = `MAT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randomInt(1000, 10000)}`;
    const rupee = (n: number) => `₹${n.toLocaleString('en-IN')}`;
    const rowsHtml = lines
      .map(
        (l) =>
          `<tr><td>${escapeHtml(l.p.name)}<br><small>${escapeHtml(l.p.brand)} · ${escapeHtml(l.p.id)}</small></td><td align="center">${l.qty} ${escapeHtml(l.p.unit)}</td><td align="right">${rupee(l.p.sellingPrice)}</td><td align="right">${rupee(l.lineTotal)}</td></tr>`
      )
      .join('');
    const rowsText = lines.map((l) => `- ${l.p.name} (${l.p.id}) x ${l.qty} ${l.p.unit} @ ${rupee(l.p.sellingPrice)} = ${rupee(l.lineTotal)}`).join('\n');
    const summaryText = `Subtotal ${rupee(subtotal)} | Delivery ${rupee(deliveryFee)} | Handling ${rupee(handlingFee)} | Total ${rupee(total)} (incl. GST)`;

    const html = `
      <h2>New order ${orderId}</h2>
      <p><b>${escapeHtml(name)}</b> · +91 ${escapeHtml(phone)}${email ? ` · ${escapeHtml(email)}` : ''}<br>
      ${businessName ? `${escapeHtml(businessName)}<br>` : ''}${gstin ? `GSTIN: ${escapeHtml(gstin)}<br>` : ''}
      Hub: ${escapeHtml(hub || '-')} · Payment: ${PAYMENT_LABELS[payment]}</p>
      <p><b>Site address:</b><br>${escapeHtml(address)}</p>
      <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">
        <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>${rowsHtml}
      </table>
      <p>${escapeHtml(summaryText)}</p>
      <p>Placed from the Matelio app/website. Call the customer to confirm stock and delivery time.</p>`;

    const { salesTo } = mailConfig();
    await sendMail({
      to: salesTo,
      replyTo: email || undefined,
      subject: `New order ${orderId} – ${name} – ${rupee(total)}`,
      html,
      text: `New order ${orderId}\n${name} +91 ${phone} ${email}\n${businessName} ${gstin}\nHub: ${hub}\nPayment: ${PAYMENT_LABELS[payment]}\nAddress: ${address}\n\n${rowsText}\n\n${summaryText}`,
    });

    if (email) {
      await sendMail({
        to: email,
        subject: `We received your order ${orderId}`,
        html: `<p>Hi ${escapeHtml(name)},</p><p>Thanks for your order <b>${orderId}</b>. Our team will call you on +91 ${escapeHtml(phone)} to confirm stock and delivery time.</p>${html.replace(/<h2>.*?<\/h2>/, '')}`,
        text: `Thanks for your order ${orderId}. Our team will call you on +91 ${phone} to confirm.\n\n${rowsText}\n\n${summaryText}`,
      }).catch((e) => console.error('Customer confirmation email failed:', e));
    }

    return NextResponse.json({
      success: true,
      orderId,
      subtotal,
      deliveryFee,
      handlingFee,
      total,
      items: lines.map((l) => ({ id: l.p.id, name: l.p.name, quantity: l.qty, unit: l.p.unit, price: l.p.sellingPrice })),
    });
  } catch (error) {
    console.error('Order API error:', error);
    return NextResponse.json({ success: false, message: 'Could not place the order. Please try again.' }, { status: 500 });
  }
}
