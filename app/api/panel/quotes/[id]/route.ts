import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { selectOne, update } from '@/lib/panel/db';
import { saveNewOrder } from '@/lib/panel/orders';
import { getHubSettings, promiseTime, resolveHubId, slaMinutes } from '@/lib/panel/hubs';
import { sheetQuote } from '@/lib/panel/sheets';
import { QUOTE_STATUSES, type Order } from '@/lib/panel/constants';
import { PRODUCTS } from '@/data/products';
import { HUBS } from '@/data/hubs';

export const dynamic = 'force-dynamic';
const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

/** PATCH { status?, quoted_total?, staff_note? } */
export const PATCH = handle(async (req: Request, { params }: { params: { id: string } }) => {
  await requireStaff('admin');
  const b = await req.json().catch(() => ({}));
  const patch: any = {};
  if (b?.status !== undefined) {
    if (!(QUOTE_STATUSES as readonly string[]).includes(b.status)) throw new HttpError(400, 'Unknown status.');
    patch.status = b.status;
  }
  if (b?.quoted_total !== undefined) patch.quoted_total = b.quoted_total === '' ? null : Math.max(0, Math.round(Number(b.quoted_total) || 0));
  if (b?.staff_note !== undefined) patch.staff_note = String(b.staff_note).slice(0, 1000);
  const [row] = await update('quotes', { id: params.id }, patch);
  if (!row) throw new HttpError(404, 'Quote not found.');
  sheetQuote(row);
  return NextResponse.json({ success: true, quote: row });
});

/**
 * POST { hub_id, items: [{ id, qty, price? }], payment_method, address } — turns a won quote into an order.
 * price lets the sales desk use the negotiated rate.
 */
export const POST = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const s = await requireStaff('admin');
  const quote: any = await selectOne('quotes', { id: params.id });
  if (!quote) throw new HttpError(404, 'Quote not found.');
  if (quote.order_id) throw new HttpError(409, `Already converted to order ${quote.order_id}.`);
  const b = await req.json().catch(() => ({}));
  const hub_id = resolveHubId(b?.hub_id);
  const hub = HUBS.find((h) => h.id === hub_id)!;
  const address = String(b?.address || '').trim().slice(0, 400);
  if (address.length < 10) throw new HttpError(400, 'Enter the full site address.');

  const items = (Array.isArray(b?.items) ? b.items : [])
    .map((i: any) => {
      const p = BY_ID.get(String(i?.id || ''));
      const qty = Math.max(0, Math.round(Number(i?.qty) || 0));
      const price = Number(i?.price) > 0 ? Math.round(Number(i.price)) : p?.sellingPrice;
      return p && qty > 0 ? { id: p.id, name: p.name, brand: p.brand, unit: p.unit, price: price!, qty, picked: null, image: p.image, slaType: p.slaType } : null;
    })
    .filter(Boolean) as Order['items'];
  if (!items.length) throw new HttpError(400, 'Add at least one product from the catalogue.');

  const settings = await getHubSettings(hub_id);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const delivery_fee = subtotal >= settings.free_above ? 0 : settings.delivery_fee;
  const deliveryType = items.some((i) => i.slaType === 'scheduled') ? 'scheduled' : 'instant';
  const now = new Date();
  const order: Order = {
    id: `MAT-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${randomInt(1000, 10000)}`,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    hub_id,
    status: 'new',
    delivery_type: deliveryType,
    promise_at: promiseTime(now, deliveryType, slaMinutes(hub.instantSla)).toISOString(),
    customer_name: quote.name,
    phone: quote.phone,
    email: quote.email,
    business_name: quote.company,
    gstin: null,
    address,
    notes: `From quote ${quote.id}${quote.project ? ` (${quote.project})` : ''}`,
    payment_method: b?.payment_method === 'upi' ? 'upi' : 'cod',
    payment_status: 'pending',
    items,
    subtotal,
    delivery_fee,
    handling_fee: settings.handling_fee,
    total: subtotal + delivery_fee + settings.handling_fee,
    dispatch: null,
    source: 'admin',
    stock_deducted: false,
  };
  await saveNewOrder(order);
  const [row] = await update('quotes', { id: quote.id }, { order_id: order.id, status: 'won', quoted_total: quote.quoted_total ?? order.total, staff_note: `${quote.staff_note ? `${quote.staff_note}\n` : ''}Converted by ${s.email}` });
  sheetQuote(row);
  return NextResponse.json({ success: true, order });
});
