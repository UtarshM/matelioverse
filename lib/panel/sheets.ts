/**
 * Copies orders and quotes into a Google Sheet.
 *
 * Set SHEETS_WEBHOOK_URL to the web-app URL of the Google Apps Script in
 * docs/google-sheets-apps-script.js (see docs/PANELS_SETUP.md). The script adds a
 * row per new order or quote and updates the row when the status changes.
 * Optional SHEETS_WEBHOOK_SECRET is sent along so the script can reject strangers.
 *
 * Never blocks or breaks an order: failures are only logged.
 */
import type { Order } from './constants';
import { STATUS_LABEL, PAYMENT_LABEL, fleetLabel } from './constants';
import { hubName } from './hubs';

export const isSheetsConfigured = () => !!process.env.SHEETS_WEBHOOK_URL;

async function post(body: Record<string, unknown>) {
  const url = process.env.SHEETS_WEBHOOK_URL;
  if (!url) return;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: process.env.SHEETS_WEBHOOK_SECRET || '', ...body }),
      signal: ctrl.signal,
      redirect: 'follow',
    });
    clearTimeout(t);
  } catch (err) {
    console.error('Google Sheets copy failed:', err);
  }
}

export function orderRow(o: Order) {
  return {
    'Order ID': o.id,
    'Placed (IST)': new Date(o.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    Hub: hubName(o.hub_id),
    Status: STATUS_LABEL[o.status] || o.status,
    Customer: o.customer_name,
    Phone: o.phone,
    Email: o.email || '',
    Business: o.business_name || '',
    GSTIN: o.gstin || '',
    Address: o.address,
    Items: o.items.map((i) => `${i.name} x ${i.qty} ${i.unit}`).join('; '),
    'Item count': o.items.reduce((s, i) => s + i.qty, 0),
    Subtotal: o.subtotal,
    'Delivery fee': o.delivery_fee,
    'Handling fee': o.handling_fee,
    Total: o.total,
    Payment: PAYMENT_LABEL[o.payment_method] || o.payment_method,
    'Payment status': o.payment_status,
    'Delivery type': o.delivery_type === 'instant' ? 'Fast' : 'Scheduled',
    'Promised by (IST)': new Date(o.promise_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    Fleet: o.dispatch ? fleetLabel(o.dispatch.fleet) : '',
    Driver: o.dispatch ? `${o.dispatch.driver_name || ''} ${o.dispatch.driver_phone || ''}`.trim() : '',
    Notes: o.notes || '',
  };
}

export const sheetOrder = (o: Order) => post({ type: 'order', key: o.id, row: orderRow(o) });

export const sheetQuote = (q: Record<string, any>) =>
  post({
    type: 'quote',
    key: q.id,
    row: {
      'Quote ID': q.id,
      'Received (IST)': new Date(q.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      Status: q.status,
      Name: q.name,
      Phone: q.phone,
      Email: q.email || '',
      Company: q.company || '',
      City: q.city || '',
      Project: q.project || '',
      Materials: (q.items || []).map((i: any) => `${i.material}: ${i.quantity} ${i.unit}`).join('; '),
      Notes: q.notes || '',
      'Quoted total': q.quoted_total || '',
    },
  });
