import { NextResponse } from 'next/server';
import { handle, HttpError, requireStaff } from '@/lib/panel/auth';
import { upsert } from '@/lib/panel/db';
import { getHubSettings, listHubs } from '@/lib/panel/hubs';
import { HUBS } from '@/data/hubs';

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  await requireStaff();
  return NextResponse.json({ success: true, hubs: await listHubs() });
});

/** Admins change any setting; hub staff can only open/close their own hub and pause fast delivery. */
export const PATCH = handle(async (req: Request) => {
  const s = await requireStaff();
  const b = await req.json().catch(() => ({}));
  const hub_id = String(b?.hub_id || '');
  if (!HUBS.some((h) => h.id === hub_id)) throw new HttpError(400, 'Unknown hub.');
  if (s.role === 'hub' && s.hub_id !== hub_id) throw new HttpError(403, 'You can only change your own hub.');
  const allowed = s.role === 'admin'
    ? ['open', 'fast_paused', 'min_order', 'delivery_fee', 'free_above', 'handling_fee', 'hours', 'manager_name', 'manager_phone']
    : ['open', 'fast_paused'];
  const current = await getHubSettings(hub_id);
  const next: any = { ...current, hub_id, updated_at: new Date().toISOString() };
  for (const k of allowed) {
    if (b[k] === undefined) continue;
    if (['open', 'fast_paused'].includes(k)) next[k] = !!b[k];
    else if (['min_order', 'delivery_fee', 'free_above', 'handling_fee'].includes(k)) next[k] = Math.max(0, Math.round(Number(b[k]) || 0));
    else next[k] = String(b[k]).slice(0, 80);
  }
  await upsert('hub_settings', next);
  return NextResponse.json({ success: true, settings: next });
});
