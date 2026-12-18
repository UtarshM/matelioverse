import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { select, update } from '@/lib/panel/db';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireStaff('admin');
  const requests = await select('requests', { order: { column: 'at', ascending: false }, limit: 300 });
  return NextResponse.json({ success: true, requests });
});

export const PATCH = handle(async (req: Request) => {
  const s = await requireStaff('admin');
  const b = await req.json().catch(() => ({}));
  if (!['open', 'in_progress', 'done'].includes(b?.status)) throw new HttpError(400, 'Unknown status.');
  const [row] = await update('requests', { id: String(b?.id || '') }, { status: b.status, handled_by: s.email, handled_at: new Date().toISOString() });
  if (!row) throw new HttpError(404, 'Request not found.');
  return NextResponse.json({ success: true, request: row });
});
