import { NextResponse } from 'next/server';
import { getSession, handle } from '@/lib/panel/auth';
import { dbMode } from '@/lib/panel/db';
import { mailConfig } from '@/app/api/_lib/mailer';
import { isSheetsConfigured } from '@/lib/panel/sheets';
import { listHubs } from '@/lib/panel/hubs';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Please sign in.' }, { status: 401 });
  const hubs = (await listHubs()).map((h) => ({ id: h.id, name: h.name, fastMinutes: h.fastMinutes, settings: h.settings, phone: h.phone, address: h.address }));
  return NextResponse.json({
    success: true,
    session,
    hubs,
    setup: { database: dbMode(), email: mailConfig().ready, sheets: isSheetsConfigured() },
  });
});
