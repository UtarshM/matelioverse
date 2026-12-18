import { NextResponse } from 'next/server';
import { handle, HttpError, listStaff, requireStaff } from '@/lib/panel/auth';
import { selectOne, upsert } from '@/lib/panel/db';
import { isEmail } from '@/app/api/_lib/mailer';
import { HUBS } from '@/data/hubs';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireStaff('admin');
  return NextResponse.json({ success: true, staff: await listStaff() });
});

/** Add or change a staff member: { email, name, role: admin|hub, hub_id, active }. */
export const POST = handle(async (req: Request) => {
  const s = await requireStaff('admin');
  const b = await req.json().catch(() => ({}));
  const email = String(b?.email || '').trim().toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Enter a valid email.');
  const role = b?.role === 'admin' ? 'admin' : 'hub';
  const hub_id = role === 'hub' ? String(b?.hub_id || '') : null;
  if (role === 'hub' && !HUBS.some((h) => h.id === hub_id)) throw new HttpError(400, 'Choose the hub this person works at.');
  if (email === s.email && (b?.active === false || role !== 'admin')) throw new HttpError(400, "You can't remove your own admin access.");
  const existing = await selectOne<any>('staff', { email });
  const row = {
    email,
    name: String(b?.name || existing?.name || email.split('@')[0]).slice(0, 80),
    role,
    hub_id,
    active: b?.active === undefined ? existing?.active ?? true : !!b.active,
    created_at: existing?.created_at || new Date().toISOString(),
  };
  await upsert('staff', row);
  return NextResponse.json({ success: true, staff: row });
});
