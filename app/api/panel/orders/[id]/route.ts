import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { applyAction, getOrderWithRacks } from '@/lib/panel/orders';

export const dynamic = 'force-dynamic';

export const GET = handle(async (_req: Request, { params }: { params: { id: string } }) => {
  const s = await requireStaff();
  const data = await getOrderWithRacks(params.id);
  if (!data) throw new HttpError(404, 'Order not found.');
  if (s.role === 'hub' && data.order.hub_id !== s.hub_id) throw new HttpError(403, 'This order belongs to another hub.');
  return NextResponse.json({ success: true, ...data });
});

/** POST { action, ...fields } — accept, reject, start_pick, save_pick, pack, dispatch, deliver, fail, retry, return, cancel, reassign, mark_paid, note. */
export const POST = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const s = await requireStaff();
  const body = await req.json().catch(() => ({}));
  const order = await applyAction(params.id, String(body?.action || ''), body, s);
  return NextResponse.json({ success: true, order });
});
