import { NextResponse } from 'next/server';
import { handle, requireStaff } from '@/lib/panel/auth';
import { select } from '@/lib/panel/db';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireStaff('admin');
  const quotes = await select('quotes', { order: { column: 'created_at', ascending: false }, limit: 500 });
  return NextResponse.json({ success: true, quotes });
});
