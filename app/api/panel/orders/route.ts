import { NextResponse } from 'next/server';
import { handle, requireStaff, scopeHub } from '@/lib/panel/auth';
import { listOrders } from '@/lib/panel/orders';

export const dynamic = 'force-dynamic';

/** GET ?hub=&status=a,b&days=30 → orders, newest first. Hub staff only see their hub. */
export const GET = handle(async (req: Request) => {
  const s = await requireStaff();
  const url = new URL(req.url);
  const days = Math.min(Number(url.searchParams.get('days')) || 30, 400);
  const status = (url.searchParams.get('status') || '').split(',').filter(Boolean);
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const orders = await listOrders({ hub_id: scopeHub(s, url.searchParams.get('hub')), status, since, limit: Number(url.searchParams.get('limit')) || 1000 });
  return NextResponse.json({ success: true, orders, now: new Date().toISOString() });
});
