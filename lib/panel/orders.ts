import { insert, newId, select, selectOne, update } from './db';
import type { Dispatch, Order, OrderEvent, OrderStatus } from './constants';
import { FLEET_TYPES, STATUS_LABEL, fleetLabel, rupee } from './constants';
import { HttpError, type Session } from './auth';
import { moveStock, racksFor } from './stock';
import { sheetOrder } from './sheets';
import { escapeHtml, mailConfig, sendMail } from '@/app/api/_lib/mailer';
import { hubName, resolveHubId } from './hubs';

export async function logEvent(order_id: string, from: string | null, to: string, actor: string, note?: string | null) {
  await insert('order_events', { id: newId('EV'), order_id, at: new Date().toISOString(), from_status: from, to_status: to, actor, note: note || null });
}

export async function saveNewOrder(order: Order) {
  await insert('orders', order);
  await logEvent(order.id, null, 'new', order.source === 'admin' ? 'admin' : 'customer', `Placed from ${order.source || 'app'}`);
  sheetOrder(order);
}

export async function getOrder(id: string) {
  return selectOne<Order>('orders', { id });
}

export async function getOrderWithRacks(id: string) {
  const order = await getOrder(id);
  if (!order) return null;
  try {
    const racks = await racksFor(order.hub_id, order.items.map((i) => i.id));
    order.items = order.items.map((i) => ({ ...i, rack: racks.get(i.id)?.rack || null, stock: racks.get(i.id)?.on_hand ?? null }) as any);
  } catch {}
  const events = await select<OrderEvent>('order_events', { eq: { order_id: id }, order: { column: 'at', ascending: true } });
  return { order, events };
}

function canAct(s: Session, order: Order) {
  if (s.role === 'admin') return;
  if (s.hub_id !== order.hub_id) throw new HttpError(403, 'This order belongs to another hub.');
}

const ADMIN_ONLY = new Set(['cancel', 'reassign', 'mark_paid']);

const FROM: Record<string, OrderStatus[]> = {
  accept: ['new'],
  reject: ['new', 'accepted'],
  start_pick: ['accepted'],
  save_pick: ['picking'],
  pack: ['picking'],
  dispatch: ['packed'],
  deliver: ['out_for_delivery'],
  fail: ['out_for_delivery'],
  retry: ['failed'],
  return: ['failed'],
  cancel: ['new', 'accepted', 'picking', 'packed', 'rejected', 'failed'],
  reassign: ['new', 'accepted', 'rejected'],
};

async function restock(order: Order, actor: string, reason: string) {
  if (!order.stock_deducted) return;
  for (const i of order.items) {
    const qty = i.picked ?? i.qty;
    if (qty > 0) await moveStock({ hub_id: order.hub_id, product_id: i.id, product_name: i.name, unit: i.unit, delta: qty, reason: 'returned', ref: order.id, actor, note: reason });
  }
}

/** Applies one action from either panel. Returns the updated order. */
export async function applyAction(id: string, action: string, body: any, s: Session): Promise<Order> {
  const order = await getOrder(id);
  if (!order) throw new HttpError(404, 'Order not found.');
  canAct(s, order);
  if (ADMIN_ONLY.has(action) && s.role !== 'admin') throw new HttpError(403, 'Only head office can do this.');
  if (FROM[action] && !FROM[action].includes(order.status)) {
    throw new HttpError(409, `Can't do that while the order is "${STATUS_LABEL[order.status]}".`);
  }

  const now = new Date().toISOString();
  const actor = s.email;
  const note = String(body?.note || body?.reason || '').slice(0, 500) || null;
  let patch: Partial<Order> = {};
  let to: OrderStatus | null = null;
  let eventNote = note;

  switch (action) {
    case 'accept':
      to = 'accepted';
      patch = { accepted_at: now };
      break;
    case 'reject':
      if (!note) throw new HttpError(400, 'Give a reason, e.g. "No stock of cement".');
      to = 'rejected';
      patch = { reason: note };
      break;
    case 'start_pick':
      to = 'picking';
      break;
    case 'save_pick':
    case 'pack': {
      const picked: Record<string, number> = body?.picked || {};
      const items = order.items.map((i) => {
        const v = picked[i.id];
        const p = v === undefined || v === null || (v as any) === '' ? (action === 'pack' ? i.picked ?? i.qty : i.picked ?? null) : Math.max(0, Math.min(i.qty, Math.round(Number(v))));
        return { ...i, picked: p };
      });
      patch = { items };
      if (action === 'pack') {
        to = 'packed';
        patch.packed_at = now;
        const short = items.filter((i) => (i.picked ?? 0) < i.qty);
        if (items.every((i) => (i.picked ?? 0) === 0)) throw new HttpError(400, 'Nothing was picked. Reject the order instead.');
        // Take picked goods out of stock.
        for (const i of items) {
          if ((i.picked ?? 0) > 0)
            await moveStock({ hub_id: order.hub_id, product_id: i.id, product_name: i.name, unit: i.unit, delta: -(i.picked as number), reason: 'sold', ref: order.id, actor });
        }
        patch.stock_deducted = true;
        if (short.length) {
          // Re-price for what is actually going out.
          const subtotal = Math.round(items.reduce((sum, i) => sum + i.price * (i.picked ?? 0), 0) * 100) / 100;
          patch.subtotal = subtotal;
          patch.total = subtotal + order.delivery_fee + order.handling_fee;
          eventNote = `Short: ${short.map((i) => `${i.name} ${i.picked ?? 0}/${i.qty}`).join(', ')}. New total ${rupee(patch.total)}.${note ? ` ${note}` : ''}`;
        }
      }
      break;
    }
    case 'dispatch': {
      const fleet = String(body?.fleet || '');
      if (!FLEET_TYPES.some((f) => f.id === fleet)) throw new HttpError(400, 'Choose the fleet type.');
      const needsDriver = fleet !== 'customer_pickup';
      const d: Dispatch = {
        fleet,
        source: String(body?.source || '').slice(0, 60) || undefined,
        driver_name: String(body?.driver_name || '').slice(0, 80) || undefined,
        driver_phone: String(body?.driver_phone || '').replace(/\D/g, '').slice(-10) || undefined,
        vehicle_no: String(body?.vehicle_no || '').toUpperCase().slice(0, 20) || undefined,
        trip_id: body?.trip_id || newId('TRIP'),
      };
      if (needsDriver && (!d.driver_name || !d.driver_phone || d.driver_phone.length !== 10)) {
        throw new HttpError(400, "Enter the driver's name and 10-digit mobile number.");
      }
      to = 'out_for_delivery';
      patch = { dispatch: d, dispatched_at: now };
      eventNote = `${fleetLabel(fleet)}${d.vehicle_no ? ` ${d.vehicle_no}` : ''}${d.driver_name ? ` · ${d.driver_name} ${d.driver_phone}` : ''}${d.source ? ` · ${d.source}` : ''}`;
      break;
    }
    case 'deliver': {
      const paid = Number(body?.paid_amount);
      to = 'delivered';
      patch = {
        delivered_at: now,
        paid_amount: Number.isFinite(paid) ? paid : order.paid_amount ?? null,
        payment_ref: String(body?.payment_ref || '').slice(0, 60) || order.payment_ref || null,
        payment_status: Number.isFinite(paid) && paid > 0 ? 'paid' : order.payment_status,
      };
      eventNote = `${Number.isFinite(paid) && paid > 0 ? `Collected ${rupee(paid)} ${order.payment_method === 'upi' ? 'by UPI' : 'in cash'}` : 'No payment recorded'}${patch.payment_ref ? ` (ref ${patch.payment_ref})` : ''}${note ? `. ${note}` : ''}`;
      break;
    }
    case 'fail':
      if (!note) throw new HttpError(400, 'Say why, e.g. "Site closed".');
      to = 'failed';
      patch = { reason: note };
      break;
    case 'retry':
      to = 'out_for_delivery';
      break;
    case 'return':
      to = 'returned';
      await restock(order, actor, 'Delivery failed, goods back at hub');
      patch = { stock_deducted: false };
      break;
    case 'cancel':
      if (!note) throw new HttpError(400, 'Give a reason for cancelling.');
      to = 'cancelled';
      await restock(order, actor, `Cancelled: ${note}`);
      patch = { reason: note, stock_deducted: false };
      break;
    case 'reassign': {
      const hub_id = resolveHubId(body?.hub_id);
      if (hub_id === order.hub_id && order.status !== 'rejected') throw new HttpError(400, 'Choose a different hub.');
      to = 'new';
      patch = { hub_id, reason: null, accepted_at: null };
      eventNote = `Moved from ${hubName(order.hub_id)} to ${hubName(hub_id)}${note ? `: ${note}` : ''}`;
      break;
    }
    case 'mark_paid': {
      const paid = Number(body?.paid_amount);
      if (!Number.isFinite(paid) || paid <= 0) throw new HttpError(400, 'Enter the amount received.');
      patch = { payment_status: 'paid', paid_amount: paid, payment_ref: String(body?.payment_ref || '').slice(0, 60) || order.payment_ref || null };
      eventNote = `Payment ${rupee(paid)} marked received${patch.payment_ref ? ` (ref ${patch.payment_ref})` : ''}`;
      break;
    }
    case 'note':
      if (!note) throw new HttpError(400, 'Write a note.');
      break;
    default:
      throw new HttpError(400, 'Unknown action.');
  }

  const [updated] = await update<Order>('orders', { id }, { ...patch, ...(to ? { status: to } : {}), updated_at: now });
  await logEvent(id, order.status, to || order.status, actor, action === 'note' ? note : eventNote);
  if (to) sheetOrder(updated);
  if (to === 'out_for_delivery' || to === 'delivered') notifyCustomer(updated).catch(() => {});

  // Same vehicle for other packed orders (one trip).
  if (action === 'dispatch' && Array.isArray(body?.also)) {
    for (const otherId of body.also.slice(0, 10)) {
      if (otherId !== id) {
        try {
          await applyAction(String(otherId), 'dispatch', { ...body, also: undefined, trip_id: updated.dispatch?.trip_id }, s);
        } catch (e) {
          console.error('Could not add order to trip', otherId, e);
        }
      }
    }
  }
  return updated;
}

async function notifyCustomer(o: Order) {
  if (!o.email || !mailConfig().ready) return;
  const d = o.dispatch;
  const isOut = o.status === 'out_for_delivery';
  const subject = isOut ? `Order ${o.id} is on the way` : `Order ${o.id} delivered`;
  const line = isOut
    ? d?.fleet === 'customer_pickup'
      ? 'Your order is packed and ready for you to collect.'
      : `Your materials left our ${escapeHtml(hubName(o.hub_id))} hub by ${escapeHtml(fleetLabel(d?.fleet))}${d?.vehicle_no ? ` (${escapeHtml(d.vehicle_no)})` : ''}. Driver: ${escapeHtml(d?.driver_name || '')} +91 ${escapeHtml(d?.driver_phone || '')}.`
    : 'Your order has been delivered. Thank you for building with Matelio.';
  await sendMail({
    to: o.email,
    subject,
    html: `<p>Hi ${escapeHtml(o.customer_name)},</p><p>${line}</p><p>Order total: ${rupee(o.total)}</p>`,
    text: `Hi ${o.customer_name}, ${line.replace(/<[^>]+>/g, '')} Order total: ${rupee(o.total)}`,
  });
}

export async function listOrders(q: { hub_id?: string | null; status?: string[]; since?: string; limit?: number }) {
  return select<Order>('orders', {
    eq: q.hub_id ? { hub_id: q.hub_id } : undefined,
    in: q.status?.length ? { status: q.status } : undefined,
    gte: q.since ? { created_at: q.since } : undefined,
    order: { column: 'created_at', ascending: false },
    limit: q.limit || 500,
  });
}
