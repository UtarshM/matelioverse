import { NextResponse } from 'next/server';
import { handle, requireStaff } from '@/lib/panel/auth';
import { select } from '@/lib/panel/db';

export const dynamic = 'force-dynamic';

/** Audit trail: latest order status changes and stock moves, with who did them. */
export const GET = handle(async () => {
  await requireStaff('admin');
  const [events, moves] = await Promise.all([
    select('order_events', { order: { column: 'at', ascending: false }, limit: 300 }),
    select('stock_moves', { order: { column: 'at', ascending: false }, limit: 300 }),
  ]);
  return NextResponse.json({ success: true, events, moves });
});
