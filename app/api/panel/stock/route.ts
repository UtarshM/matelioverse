import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff, scopeHub, writableHub } from '@/lib/panel/auth';
import { select, upsert } from '@/lib/panel/db';
import { moveStock, type StockMove, type StockRow } from '@/lib/panel/stock';
import { categoryOf, PANEL_CATEGORIES, PANEL_PRODUCTS, PRODUCT_BY_ID as BY_ID } from '@/lib/panel/products';
import { HUBS } from '@/data/hubs';

export const dynamic = 'force-dynamic';

/**
 * GET ?hub=ahmedabad → that hub's stock (every product customers can buy, plus anything else stocked).
 * GET ?hub=all (admin) → every hub, for the stock grid.
 * Also returns the latest stock moves.
 */
export const GET = handle(async (req: Request) => {
  const s = await requireStaff();
  const url = new URL(req.url);
  const hub = scopeHub(s, url.searchParams.get('hub'));
  const rows = await select<StockRow>('stock', hub ? { eq: { hub_id: hub } } : {});
  const moves = await select<StockMove>('stock_moves', { eq: hub ? { hub_id: hub } : undefined, order: { column: 'at', ascending: false }, limit: 200 });

  const ids = new Set<string>([...PANEL_PRODUCTS.map((p) => p.id), ...rows.map((r) => r.product_id)]);
  const rowOf = new Map(rows.map((r) => [r.product_id, r]));
  const products = Array.from(ids).map((id) => {
    const p = BY_ID.get(id);
    const r = rowOf.get(id);
    return {
      id,
      name: p?.name || r?.product_name || id,
      brand: p?.brand || '',
      category: p ? categoryOf(p).slug : '',
      unit: p?.unit || r?.unit || '',
      image: p?.image || '',
      slaType: p?.slaType || 'scheduled',
    };
  });
  return NextResponse.json({ success: true, products, stock: rows, moves, categories: PANEL_CATEGORIES });
});

/**
 * POST { action, hub_id, product_id, ... }
 *  adjust   { qty (+/-), reason: damaged|lost|found|returned, note }
 *  count    { counted }            set to a counted number
 *  rack     { rack, reorder_level }
 *  transfer { to_hub, qty }        admin only
 */
export const POST = handle(async (req: Request) => {
  const s = await requireStaff();
  const b = await req.json().catch(() => ({}));
  const hub_id = writableHub(s, b?.hub_id);
  if (!hub_id || !HUBS.some((h) => h.id === hub_id)) throw new HttpError(400, 'Choose a hub.');
  const p = BY_ID.get(String(b?.product_id || ''));
  if (!p) throw new HttpError(400, 'Unknown product.');
  const base = { hub_id, product_id: p.id, product_name: p.name, unit: p.unit, actor: s.email, note: String(b?.note || '').slice(0, 300) || null };

  switch (b?.action) {
    case 'adjust': {
      const qty = Math.round(Number(b?.qty));
      const reason = String(b?.reason || '');
      if (!qty) throw new HttpError(400, 'Enter a quantity.');
      if (!['damaged', 'lost', 'found', 'returned'].includes(reason)) throw new HttpError(400, 'Choose a reason.');
      const signed = ['damaged', 'lost'].includes(reason) ? -Math.abs(qty) : Math.abs(qty);
      return NextResponse.json({ success: true, ...(await moveStock({ ...base, delta: signed, reason })) });
    }
    case 'count': {
      const counted = Number(b?.counted);
      if (!Number.isFinite(counted) || counted < 0) throw new HttpError(400, 'Enter the counted quantity.');
      return NextResponse.json({ success: true, ...(await moveStock({ ...base, setTo: counted, reason: 'count' })) });
    }
    case 'rack': {
      const rack = String(b?.rack || '').trim().toUpperCase().slice(0, 20) || null;
      const current = (await select<StockRow>('stock', { eq: { hub_id, product_id: p.id } }))[0];
      await upsert('stock', {
        hub_id,
        product_id: p.id,
        product_name: p.name,
        unit: p.unit,
        on_hand: current?.on_hand ?? 0,
        rack,
        reorder_level: b?.reorder_level !== undefined ? Math.max(0, Math.round(Number(b.reorder_level) || 0)) : current?.reorder_level ?? 10,
        updated_at: new Date().toISOString(),
      });
      return NextResponse.json({ success: true });
    }
    case 'transfer': {
      if (s.role !== 'admin') throw new HttpError(403, 'Only head office can move stock between hubs.');
      const to = String(b?.to_hub || '');
      const qty = Math.abs(Math.round(Number(b?.qty)));
      if (!HUBS.some((h) => h.id === to) || to === hub_id) throw new HttpError(400, 'Choose a different hub to send to.');
      if (!qty) throw new HttpError(400, 'Enter a quantity.');
      const ref = `Transfer ${hub_id} → ${to}`;
      await moveStock({ ...base, delta: -qty, reason: 'transfer_out', ref });
      await moveStock({ ...base, hub_id: to, delta: qty, reason: 'transfer_in', ref });
      return NextResponse.json({ success: true });
    }
  }
  throw new HttpError(400, 'Unknown action.');
});
