import { NextResponse } from 'next/server';
import { createHash, randomInt } from 'crypto';
import { PRODUCTS } from '@/data/products';
import { APP_PRODUCTS } from '@/lib/appCatalogue';
import { unitPrice, webDeliveryFee } from '@/lib/pricing';
import { cleanText, escapeHtml, isEmail, isPhone, mailConfig, sendMail } from '../_lib/mailer';
import { isDbReady, select } from '@/lib/panel/db';
import { getOrder, saveNewOrder } from '@/lib/panel/orders';
import { applyPrice } from '@/lib/panel/overrides';
import { getHubSettings, hubName, promiseTime, resolveHubId, slaMinutes } from '@/lib/panel/hubs';
import { HUBS } from '@/data/hubs';
import type { Order } from '@/lib/panel/constants';

const PRODUCT_BY_ID = new Map([...PRODUCTS, ...APP_PRODUCTS].map((p) => [p.id, p]));
const PAYMENT_LABELS: Record<string, string> = {
  cod: 'Cash on delivery',
  upi: 'UPI on delivery',
  credit: 'Matelio Credit asked for (to be approved)',
};

/** Price changes and hidden products set in Admin → Catalogue. */
async function loadOverrides(ids: string[]) {
  if (!isDbReady() || !ids.length) return new Map<string, { price: number | null; active: boolean }>();
  const rows = await select<{ product_id: string; price: number | null; active: boolean }>('product_overrides', { in: { product_id: ids } });
  return new Map(rows.map((o) => [o.product_id, o]));
}

/** Whole paise: 27.21 x 9 is 244.89, not 244.89000000000001. */
const money = (n: number) => Math.round(n * 100) / 100;

/**
 * Places an order request. Prices are taken from the catalogue on the server,
 * never from the app. The order is saved for the Admin and Hub panels (when their database
 * is set up) and emailed to the sales desk, who confirm by phone.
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
    const notes = cleanText(body?.notes, 400);
    const payment = PAYMENT_LABELS[cleanText(body?.paymentMethod, 10)] ? cleanText(body?.paymentMethod, 10) : 'cod';

    if (!name || !isPhone(phone) || (email && !isEmail(email)) || address.length < 10) {
      return NextResponse.json(
        { success: false, message: 'Please enter your name, a valid 10-digit mobile number and the full site address.' },
        { status: 400 }
      );
    }

    const rawItems: any[] = Array.isArray(body?.items) ? body.items.slice(0, 60) : [];
    const overrides = await loadOverrides(rawItems.map((i) => String(i?.id || '')).filter((id) => PRODUCT_BY_ID.has(id))).catch((e) => {
      console.error('Could not read price changes:', e);
      return new Map<string, { price: number | null; active: boolean }>();
    });
    const lines = rawItems
      .map((i) => {
        const base = PRODUCT_BY_ID.get(String(i?.id || ''));
        const changed = base && overrides.get(base.id);
        const p = base && changed?.active !== false ? applyPrice(base, changed?.price) : null;
        const qty = Math.min(Math.max(parseInt(i?.quantity, 10) || 0, 0), 10000);
        if (!p || qty <= 0) return null;
        const price = unitPrice(p, qty); // the bulk price shown on the product page
        return { p, qty, price, lineTotal: money(price * qty) };
      })
      .filter(Boolean) as { p: (typeof PRODUCTS)[number]; qty: number; price: number; lineTotal: number }[];

    if (lines.length === 0) {
      return NextResponse.json({ success: false, message: 'Your cart is empty or has items we no longer sell.' }, { status: 400 });
    }

    // Never drop an item quietly: the customer would get less than they ordered
    const sent = Array.isArray(body?.items) ? body.items.length : 0;
    if (lines.length !== sent) {
      return NextResponse.json(
        {
          success: false,
          message:
            sent > 60
              ? 'Please split this into orders of up to 60 items.'
              : 'Some items in your cart are no longer sold. Please remove them and try again.',
        },
        { status: 409 }
      );
    }

    const soldOut = lines.filter((l) => !l.p.inStock).map((l) => l.p.name);
    if (soldOut.length) {
      return NextResponse.json(
        { success: false, message: `Out of stock: ${soldOut.join(', ')}. Please remove it from your cart and try again.` },
        { status: 409 }
      );
    }

    const subtotal = money(lines.reduce((s, l) => s + l.lineTotal, 0));
    const hubId = resolveHubId(hub);
    const settings = await getHubSettings(hubId); // open, ₹49 under ₹499 and ₹9 handling unless changed in the panels
    if (!settings.open) {
      return NextResponse.json(
        { success: false, message: `The ${hubName(hubId)} hub is closed right now. Please choose another hub or call +91 98249 39888.` },
        { status: 409 }
      );
    }
    if (settings.min_order > 0 && subtotal < settings.min_order) {
      return NextResponse.json(
        { success: false, message: `Minimum order at ${hubName(hubId)} is ₹${settings.min_order.toLocaleString('en-IN')}.` },
        { status: 400 }
      );
    }
    // The website's cart has its own fees. Prices include GST.
    const isWeb = body?.channel === 'web';
    const deliveryFee = isWeb ? webDeliveryFee(subtotal) : subtotal >= settings.free_above ? 0 : settings.delivery_fee;
    const handlingFee = isWeb ? 0 : settings.handling_fee;
    const total = money(subtotal + deliveryFee + handlingFee);

    // The app sends the same requestId when a customer retries after a lost reply, so the
    // repeat carries the same order number and the sales desk can see it is one order.
    const requestId = cleanText(body?.requestId, 60);
    const orderNo =
      requestId.length >= 8
        ? 1000 + (createHash('sha256').update(`${requestId}|${phone}`).digest().readUInt32BE(0) % 9000)
        : randomInt(1000, 10000);
    const now = new Date();
    const idOf = (no: number) => `MAT-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${no}`;
    let orderId = idOf(orderNo);

    let saved = false;
    let isRepeat = false;
    if (isDbReady()) {
      try {
        const existing = await getOrder(orderId);
        isRepeat = !!existing && requestId.length >= 8 && existing.phone === phone && existing.total === total;
        if (existing && !isRepeat) orderId = idOf(randomInt(10000, 100000)); // the number is taken by another order
        if (!isRepeat) {
          const deliveryType = lines.some((l) => l.p.slaType === 'scheduled') || settings.fast_paused ? 'scheduled' : 'instant';
          const record: Order = {
            id: orderId,
            created_at: now.toISOString(),
            updated_at: now.toISOString(),
            hub_id: hubId,
            status: 'new',
            delivery_type: deliveryType,
            promise_at: promiseTime(now, deliveryType, slaMinutes(HUBS.find((h) => h.id === hubId)!.instantSla)).toISOString(),
            customer_name: name,
            phone,
            email: email || null,
            business_name: businessName || null,
            gstin: gstin || null,
            address,
            notes: notes || null,
            payment_method: payment as Order['payment_method'],
            payment_status: 'pending',
            items: lines.map((l) => ({
              id: l.p.id,
              name: l.p.name,
              brand: l.p.brand,
              unit: l.p.unit,
              price: l.price,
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
            source: isWeb ? 'web' : 'app',
            stock_deducted: false,
          };
          await saveNewOrder(record);
        }
        saved = true;
      } catch (e) {
        console.error('Could not save the order to the database:', e);
      }
    }

    const reply = () =>
      NextResponse.json({
        success: true,
        orderId,
        subtotal,
        deliveryFee,
        handlingFee,
        total,
        items: lines.map((l) => ({ id: l.p.id, name: l.p.name, quantity: l.qty, unit: l.p.unit, price: l.price })),
      });
    if (isRepeat) return reply(); // already saved and emailed the first time

    const rupee = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
    const rowsHtml = lines
      .map(
        (l) =>
          `<tr><td>${escapeHtml(l.p.name)}<br><small>${escapeHtml(l.p.brand)} · ${escapeHtml(l.p.id)}</small></td><td align="center">${l.qty} ${escapeHtml(l.p.unit)}</td><td align="right">${rupee(l.price)}</td><td align="right">${rupee(l.lineTotal)}</td></tr>`
      )
      .join('');
    const rowsText = lines.map((l) => `- ${l.p.name} (${l.p.id}) x ${l.qty} ${l.p.unit} @ ${rupee(l.price)} = ${rupee(l.lineTotal)}`).join('\n');
    const summaryText = `Subtotal ${rupee(subtotal)} | Delivery ${rupee(deliveryFee)} | Handling ${rupee(handlingFee)} | Total ${rupee(total)} (incl. GST)`;

    // Not saved and no working email: the order is not lost, the customer sends it on WhatsApp
    const viaWhatsApp = () =>
      NextResponse.json(
        {
          success: false,
          message: 'Please send this order on WhatsApp to +91 98249 39888, or call us on the same number.',
          orderId,
          total,
          whatsappText: [
            `New order ${orderId}`,
            `${name}, +91 ${phone}`,
            [businessName, gstin && `GSTIN ${gstin}`].filter(Boolean).join(', '),
            `Address: ${address}`,
            `Payment: ${PAYMENT_LABELS[payment]}`,
            notes && `Notes: ${notes}`,
            '',
            ...lines.map((l) => `- ${l.p.name} x ${l.qty} ${l.p.unit} = ${rupee(l.lineTotal)}`),
            '',
            `Total ${rupee(total)} (incl. GST, delivery ${rupee(deliveryFee)})`,
          ]
            .filter((t, i, all) => t || (i > 5 && all[i - 1]))
            .join('\n'),
        },
        { status: 503 }
      );
    if (!mailConfig().ready) {
      if (saved) return reply();
      console.error('Order received but email is not configured (SMTP_PASS).');
      return viaWhatsApp();
    }

    const html = `
      <h2>New order ${orderId}</h2>
      <p><b>${escapeHtml(name)}</b> · +91 ${escapeHtml(phone)}${email ? ` · ${escapeHtml(email)}` : ''}<br>
      ${businessName ? `${escapeHtml(businessName)}<br>` : ''}${gstin ? `GSTIN: ${escapeHtml(gstin)}<br>` : ''}
      Hub: ${escapeHtml(hub || hubName(hubId))} · Payment: ${PAYMENT_LABELS[payment]}</p>
      <p><b>Site address:</b><br>${escapeHtml(address)}</p>
      ${notes ? `<p><b>Delivery notes:</b><br>${escapeHtml(notes)}</p>` : ''}
      <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse">
        <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>${rowsHtml}
      </table>
      <p>${escapeHtml(summaryText)}</p>
      <p>Placed from the Matelio app/website.${saved ? ` It is in the Admin panel: /admin/orders/${orderId}.` : ''} Call the customer to confirm stock and delivery time.</p>`;

    const { salesTo } = mailConfig();
    const reachedSales = await sendMail({
      to: salesTo,
      replyTo: email || undefined,
      subject: `New order ${orderId} – ${name} – ${rupee(total)}`,
      html,
      text: `New order ${orderId}\n${name} +91 ${phone} ${email}\n${businessName} ${gstin}\nHub: ${hub}\nPayment: ${PAYMENT_LABELS[payment]}\nAddress: ${address}\n${notes ? `Notes: ${notes}\n` : ''}\n${rowsText}\n\n${summaryText}`,
    }).then(
      () => true,
      (e) => {
        console.error('Order email failed:', e);
        return false;
      }
    );
    if (!reachedSales && !saved) return viaWhatsApp();

    if (email) {
      await sendMail({
        to: email,
        subject: `We received your order ${orderId}`,
        html: `<p>Hi ${escapeHtml(name)},</p><p>Thanks for your order <b>${orderId}</b>. Our team will call you on +91 ${escapeHtml(phone)} to confirm stock and delivery time.</p>${html.replace(/<h2>.*?<\/h2>/, '')}`,
        text: `Thanks for your order ${orderId}. Our team will call you on +91 ${phone} to confirm.\n\n${rowsText}\n\n${summaryText}`,
      }).catch((e) => console.error('Customer confirmation email failed:', e));
    }

    return reply();
  } catch (error) {
    console.error('Order API error:', error);
    return NextResponse.json({ success: false, message: 'Could not place the order. Please try again.' }, { status: 500 });
  }
}
