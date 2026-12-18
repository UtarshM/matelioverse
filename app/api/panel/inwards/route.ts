import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff, scopeHub, writableHub } from '@/lib/panel/auth';
import { insert, newId, select } from '@/lib/panel/db';
import { moveStock } from '@/lib/panel/stock';
import { PRODUCTS } from '@/data/products';
import { HUBS } from '@/data/hubs';

export const dynamic = 'force-dynamic';
const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

export const GET = handle(async (req: Request) => {
  const s = await requireStaff();
  const hub = scopeHub(s, new URL(req.url).searchParams.get('hub'));
  const inwards = await select('inwards', { eq: hub ? { hub_id: hub } : undefined, order: { column: 'at', ascending: false }, limit: 200 });
  return NextResponse.json({ success: true, inwards });
});

/** Goods received from a supplier, plant or another hub. Stock goes up by (received − damaged). */
export const POST = handle(async (req: Request) => {
  const s = await requireStaff();
  const b = await req.json().catch(() => ({}));
  const hub_id = writableHub(s, b?.hub_id);
  if (!hub_id || !HUBS.some((h) => h.id === hub_id)) throw new HttpError(400, 'Choose a hub.');
  const supplier = String(b?.supplier || '').trim().slice(0, 120);
  if (!supplier) throw new HttpError(400, 'Enter the supplier name.');
  const items = (Array.isArray(b?.items) ? b.items : [])
    .map((i: any) => {
      const p = BY_ID.get(String(i?.product_id || ''));
      const received = Math.max(0, Math.round(Number(i?.received) || 0));
      const damaged = Math.max(0, Math.min(received, Math.round(Number(i?.damaged) || 0)));
      const expected = i?.expected === '' || i?.expected === undefined ? null : Math.max(0, Math.round(Number(i.expected) || 0));
      return p && received > 0 ? { product_id: p.id, name: p.name, unit: p.unit, expected, received, damaged, rack: String(i?.rack || '').trim().toUpperCase() || null } : null;
    })
    .filter(Boolean);
  if (!items.length) throw new HttpError(400, 'Add at least one product with the quantity received.');

  const id = newId('GRN');
  const record = {
    id,
    at: new Date().toISOString(),
    hub_id,
    supplier,
    invoice_no: String(b?.invoice_no || '').slice(0, 60) || null,
    vehicle: String(b?.vehicle || '').toUpperCase().slice(0, 30) || null,
    items,
    actor: s.email,
    note: String(b?.note || '').slice(0, 500) || null,
  };
  await insert('inwards', record);
  for (const i of items as any[]) {
    await moveStock({ hub_id, product_id: i.product_id, product_name: i.name, unit: i.unit, delta: i.received - i.damaged, reason: 'received', ref: id, actor: s.email, rack: i.rack, note: `${supplier}${record.invoice_no ? ` inv ${record.invoice_no}` : ''}${i.damaged ? `, ${i.damaged} damaged` : ''}` });
  }
  return NextResponse.json({ success: true, inward: record });
});
