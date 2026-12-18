import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { PRODUCTS } from '@/data/products';
import { cleanText, escapeHtml, isEmail, isPhone, mailConfig, sendMail } from '../_lib/mailer';
import { isDbReady, select } from '@/lib/panel/db';
import { saveNewOrder } from '@/lib/panel/orders';
import { getHubSettings, hubName, promiseTime, resolveHubId, slaMinutes } from '@/lib/panel/hubs';
import { HUBS } from '@/data/hubs';
import type { Order } from '@/lib/panel/constants';

const PRODUCT_BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

/** Price changes and hidden products set in Admin → Catalogue. */
async function loadOverrides(ids: string[]) {
  try {
    const rows = await select<{ product_id: string; price: number | null; active: boolean }>('product_overrides', { in: { product_id: ids.filter(Boolean) } });
    return new Map(rows.map((r) => [r.product_id, r]));
  } catch {
    return new Map();
  }
}
const PAYMENT_LABELS: Record<string, string> = {
  cod: 'Cash on delivery',
  upi: 'UPI on delivery',
};

/**
 * Places an order. Prices are taken from the catalogue on the server, never from the app.
 * The order is saved to the database (Admin and Hub panels), copied to the Google
 * Sheet, and emailed to the sales desk and the customer.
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
    const overrides = isDbReady() ? await loadOverrides(rawItems.map((i) => String(i?.id || ''))) : new Map();
    const lines = rawItems
      .map((i) => {
        const base = PRODUCT_BY_ID.get(String(i?.id || ''));
        const o = base ? overrides.get(base.id) : null;
        if (!base || o?.active === false) return null;
        const p = o?.price ? { ...base, sellingPrice: Number(o.price) } : base;
        const qty = Math.min(Math.max(parseInt(i?.quantity, 10) || 0, 0), 10000);
        return qty > 0 ? { p, qty, lineTotal: p.sellingPrice * qty } : null;
      })
      .filter(Boolean) as { p: (typeof PRODUCTS)[number]; qty: number; lineTotal: number }[];

    if (lines.length === 0) {
      return NextResponse.json({ success: false, message: 'Your cart is empty or has items we no longer sell.' }, { status: 400 });
    }

    const hubId = resolveHubId(hub);
    const hubInfo = HUBS.find((h) => h.id === hubId)!;
    const settings = await getHubSettings(hubId);
    if (!settings.open) {
      return NextResponse.json(
        { success: false, message: `The ${hubName(hubId)} hub is closed right now. Please choose another hub or call +91 98249 39888.` },
        { status: 409 }
      );
    }

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    if (settings.min_order > 0 && subtotal < settings.min_order) {
      return NextResponse.json(
        { success: false, message: `Minimum order at ${hubName(hubId)} is ₹${settings.min_order.toLocaleString('en-IN')}.` },
        { status: 400 }
      );
    }
    const deliveryFee = subtotal >= settings.free_above ? 0 : settings.delivery_fee;
    const handlingFee = settings.handling_fee;
    const total = subtotal + deliveryFee + handlingFee;
    const anyScheduled = lines.some((l) => l.p.slaType === 'scheduled');
    const deliveryType: 'instant' | 'scheduled' = anyScheduled || settings.fast_paused ? 'scheduled' : 'instant';

    const dbReady = isDbReady();
    if (!dbReady && !mailConfig().ready) {
      console.error('Order received but neither the database nor email is configured.');
      return NextResponse.json(
        { success: false, message: 'Online ordering is temporarily unavailable. Please call +91 98249 39888 to order.' },
        { status: 503 }
      );
    }

    const orderId = `MAT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randomInt(1000, 10000)}`;
    const now = new Date();
    const record: Order = {
      id: orderId,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      hub_id: hubId,
      status: 'new',
      delivery_type: deliveryType,
      promise_at: promiseTime(now, deliveryType, slaMinutes(hubInfo.instantSla)).toISOString(),
      customer_name: name,
      phone,
      email: email || null,
      business_name: businessName || null,
      gstin: gstin || null,
      address,
      notes: cleanText(body?.notes, 500) || null,
      payment_method: payment as 'cod' | 'upi',
      payment_status: 'pending',
      items: lines.map((l) => ({
        id: l.p.id,
        name: l.p.name,
        brand: l.p.brand,
        unit: l.p.unit,
        price: l.p.sellingPrice,
        qty: l.qty,
        picked: null,
        image: l.p.image,
        slaType: l.p.slaType,
      })),
      subtotal,
      delivery_fee: deliveryFee,
      handling_fee: handlingFee,
      total,
      dispatch: null,
      source: cleanText(body?.source, 20) || 'app',
      stock_deducted: false,
    };

    let saved = false;
    if (dbReady) {
      try {
        await saveNewOrder(record);
        saved = true;
      } catch (e) {
        console.error('Could not save order to the database:', e);
        if (!mailConfig().ready) {
          return NextResponse.json({ success: false, message: 'Could not place the order. Please try again.' }, { status: 500 });
        }
      }
    }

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
      Hub: ${escapeHtml(hubName(hubId))} · ${deliveryType === 'instant' ? 'Fast delivery' : 'Scheduled delivery'} · Payment: ${PAYMENT_LABELS[payment]}</p>
      <p><b>Site address:</b><br>${escapeHtml(address)}</p>
      <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">
        <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>${rowsHtml}
      </table>
      <p>${escapeHtml(summaryText)}</p>
      <p>Placed from the Matelio app/website.${saved ? ' Open it in the Admin panel: /admin/orders/' + orderId : ' Call the customer to confirm stock and delivery time.'}</p>`;

    const { salesTo, ready: mailReady } = mailConfig();
    if (mailReady) {
      const salesMail = sendMail({
        to: salesTo,
        replyTo: email || undefined,
        subject: `New order ${orderId} – ${name} – ${rupee(total)}`,
        html,
        text: `New order ${orderId}\n${name} +91 ${phone} ${email}\n${businessName} ${gstin}\nHub: ${hubName(hubId)}\nPayment: ${PAYMENT_LABELS[payment]}\nAddress: ${address}\n\n${rowsText}\n\n${summaryText}`,
      });
      // Once the order is saved, a failed email must not fail the order.
      if (saved) await salesMail.catch((e) => console.error('Sales order email failed:', e));
      else await salesMail;
    }

    if (email && mailReady) {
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
