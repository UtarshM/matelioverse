import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { select, upsert } from '@/lib/panel/db';
import { revalidateTag } from 'next/cache';
import { categoryOf, PANEL_CATEGORIES, PANEL_PRODUCTS, PRODUCT_BY_ID as BY_ID, searchPanel } from '@/lib/panel/products';
import { departmentOf } from '@/lib/departments';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 50;

/** GET ?q=&category=&changed=1&page= → every product customers can buy, 50 at a time, with price overrides. */
export const GET = handle(async (req: Request) => {
  await requireStaff();
  const params = new URL(req.url).searchParams;
  const q = (params.get('q') || '').trim();
  const category = params.get('category') || '';
  const overrides = await select<{ product_id: string; price: number | null; mrp: number | null; active: boolean; updated_at: string; updated_by: string }>('product_overrides');
  const oMap = new Map(overrides.map((o) => [o.product_id, o]));
  let list = PANEL_PRODUCTS;
  if (category) list = list.filter((p) => departmentOf(p.id)?.dept === category);
  if (params.get('changed') === '1') list = list.filter((p) => oMap.has(p.id));
  if (q) list = searchPanel(list, q);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, parseInt(params.get('page') || '1', 10) || 1));
  const products = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    isPrivateLabel: !!p.isPrivateLabel,
    category: categoryOf(p).name,
    unit: p.unit,
    mrp: p.mrp,
    sellingPrice: p.sellingPrice,
    bulkPricing: p.bulkPricing || [],
    slaType: p.slaType,
    image: p.image,
    minOrderQty: p.minOrderQty || 1,
    override: oMap.get(p.id) || null,
  }));
  return NextResponse.json({ success: true, products, found: list.length, page, pages, total: PANEL_PRODUCTS.length, categories: PANEL_CATEGORIES });
});

/** PATCH { product_id, price?, active? } — admin only. price null = back to catalogue price. */
export const PATCH = handle(async (req: Request) => {
  const s = await requireStaff('admin');
  const b = await req.json().catch(() => ({}));
  const p = BY_ID.get(String(b?.product_id || ''));
  if (!p) throw new HttpError(400, 'Unknown product.');
  const price = b?.price === null || b?.price === '' ? null : Number(b?.price);
  if (price !== null && price !== undefined && (!Number.isFinite(price) || price <= 0)) throw new HttpError(400, 'Enter a valid price.');
  if (price && price > p.mrp) throw new HttpError(400, `The price cannot be above the MRP (₹${p.mrp}).`);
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
  revalidateTag('product-overrides');
  return NextResponse.json({ success: true, override: row });
});
