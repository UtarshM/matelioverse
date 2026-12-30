import { insert, newId, select, selectOne, upsert } from './db';

export interface StockRow {
  hub_id: string;
  product_id: string;
  product_name: string;
  unit: string;
  on_hand: number;
  rack: string | null;
  reorder_level: number;
  updated_at?: string;
}

export interface StockMove {
  id: string;
  at: string;
  hub_id: string;
  product_id: string;
  product_name?: string;
  qty: number;
  reason: string;
  ref?: string | null;
  actor: string;
  note?: string | null;
  balance?: number;
}

/**
 * Changes stock for one product at one hub and logs the move.
 * delta: + adds, − removes. With setTo, the count is set to that number
 * (stock count) and the difference is logged.
 */
export async function moveStock(opts: {
  hub_id: string;
  product_id: string;
  product_name?: string;
  unit?: string;
  delta?: number;
  setTo?: number;
  reason: string;
  ref?: string | null;
  actor: string;
  note?: string | null;
  rack?: string | null;
}) {
  const now = new Date().toISOString();
  const current = await selectOne<StockRow>('stock', { hub_id: opts.hub_id, product_id: opts.product_id });
  const before = Number(current?.on_hand) || 0;
  const after = opts.setTo !== undefined ? Math.max(0, Math.round(opts.setTo)) : before + Math.round(opts.delta || 0);
  const diff = after - before;

  await upsert('stock', {
    hub_id: opts.hub_id,
    product_id: opts.product_id,
    product_name: opts.product_name || current?.product_name || opts.product_id,
    unit: opts.unit || current?.unit || '',
    on_hand: after,
    rack: opts.rack !== undefined && opts.rack !== null && opts.rack !== '' ? opts.rack.toUpperCase() : current?.rack ?? null,
    reorder_level: current?.reorder_level ?? 10,
    updated_at: now,
  });

  if (diff !== 0 || opts.setTo !== undefined) {
    await insert('stock_moves', {
      id: newId('SM'),
      at: now,
      hub_id: opts.hub_id,
      product_id: opts.product_id,
      product_name: opts.product_name || current?.product_name || opts.product_id,
      qty: diff,
      reason: opts.reason,
      ref: opts.ref || null,
      actor: opts.actor,
      note: opts.note || null,
      balance: after,
    });
  }
  return { before, after };
}

export async function stockForHub(hub_id: string) {
  return select<StockRow>('stock', { eq: { hub_id } });
}

/** Rack codes for a set of products at a hub, for sorting pick lists. */
export async function racksFor(hub_id: string, productIds: string[]) {
  if (!productIds.length) return new Map<string, StockRow>();
  const rows = await select<StockRow>('stock', { eq: { hub_id }, in: { product_id: productIds } });
  return new Map(rows.map((r) => [r.product_id, r]));
}
