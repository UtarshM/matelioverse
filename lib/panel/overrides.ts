import { unstable_cache } from 'next/cache';
import type { Product } from '@/types';
import { isDbReady, select } from './db';

interface Override { product_id: string; price: number | null; active: boolean }

const load = unstable_cache(() => select<Override>('product_overrides'), ['product-overrides'], { revalidate: 60, tags: ['product-overrides'] });

/** The shop with the prices and hidden products set in Admin → Catalogue, so customers see what they are charged. */
export async function withOverrides(list: Product[]): Promise<Product[]> {
  if (!isDbReady()) return list;
  let rows: Override[] = [];
  try {
    rows = await load();
  } catch (e) {
    console.error('Could not read price changes:', e);
  }
  if (!rows.length) return list;
  const map = new Map(rows.map((r) => [r.product_id, r]));
  return list.filter((p) => map.get(p.id)?.active !== false).map((p) => applyPrice(p, map.get(p.id)?.price));
}

export function applyPrice(p: Product, price?: number | null): Product {
  if (!price) return p;
  const sellingPrice = Number(price);
  return { ...p, sellingPrice, discountPercent: Math.max(0, Math.round((1 - sellingPrice / p.mrp) * 100)) };
}
