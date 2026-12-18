import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { select, upsert } from '@/lib/panel/db';
import { CURATED_PRODUCTS, PRODUCTS } from '@/data/products';

export const dynamic = 'force-dynamic';
const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));

/** GET ?q= → curated products (or search results across the full catalogue) with price overrides. */
export const GET = handle(async (req: Request) => {
  await requireStaff();
  const q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase();
  const overrides = await select<{ product_id: string; price: number | null; mrp: number | null; active: boolean; updated_at: string; updated_by: string }>('product_overrides');
  const oMap = new Map(overrides.map((o) => [o.product_id, o]));
  const list = q
    ? PRODUCTS.filter((p) => `${p.name} ${p.brand} ${p.category} ${p.id}`.toLowerCase().includes(q)).slice(0, 80)
    : [...CURATED_PRODUCTS, ...overrides.map((o) => BY_ID.get(o.product_id)).filter((p) => p && !CURATED_PRODUCTS.some((c) => c.id === p.id))];
  const products = list.map((p: any) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    isPrivateLabel: !!p.isPrivateLabel,
    category: p.category,
    unit: p.unit,
    mrp: p.mrp,
    sellingPrice: p.sellingPrice,
    bulkPricing: p.bulkPricing || [],
    slaType: p.slaType,
    image: p.image,
    minOrderQty: p.minOrderQty || 1,
    override: oMap.get(p.id) || null,
  }));
  return NextResponse.json({ success: true, products, total: PRODUCTS.length });
});

/** PATCH { product_id, price?, active? } — admin only. price null = back to catalogue price. */
export const PATCH = handle(async (req: Request) => {
  const s = await requireStaff('admin');
  const b = await req.json().catch(() => ({}));
  const p = BY_ID.get(String(b?.product_id || ''));
  if (!p) throw new HttpError(400, 'Unknown product.');
  const price = b?.price === null || b?.price === '' ? null : Number(b?.price);
  if (price !== null && price !== undefined && (!Number.isFinite(price) || price <= 0)) throw new HttpError(400, 'Enter a valid price.');
  const current = (await select<any>('product_overrides', { eq: { product_id: p.id } }))[0];
  const row = {
    product_id: p.id,
    price: price === undefined ? current?.price ?? null : price,
    mrp: current?.mrp ?? null,
    active: b?.active === undefined ? current?.active ?? true : !!b.active,
    updated_at: new Date().toISOString(),
    updated_by: s.email,
  };
  await upsert('product_overrides', row);
  return NextResponse.json({ success: true, override: row });
});
