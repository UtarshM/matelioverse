import { HUBS } from '@/data/hubs';
import type { Hub } from '@/types';
import { isDbReady, select, selectOne } from './db';

export interface HubSettings {
  hub_id: string;
  open: boolean;
  fast_paused: boolean;
  min_order: number;
  delivery_fee: number;
  free_above: number;
  handling_fee: number;
  hours: string;
  manager_name?: string | null;
  manager_phone?: string | null;
  updated_at?: string;
}

export type HubWithSettings = Hub & { settings: HubSettings; fastMinutes: number };

export const DEFAULT_SETTINGS = (hub_id: string): HubSettings => ({
  hub_id,
  open: true,
  fast_paused: false,
  min_order: 0,
  delivery_fee: 49,
  free_above: 499,
  handling_fee: 9,
  hours: '8:00 AM – 8:00 PM',
});

/** "90 Mins Delivery" → 90, "2 Hours Delivery" → 120. */
export function slaMinutes(text: string) {
  const m = /(\d+(?:\.\d+)?)\s*(min|hour|hr)/i.exec(text || '');
  if (!m) return 90;
  return /min/i.test(m[2]) ? Number(m[1]) : Math.round(Number(m[1]) * 60);
}

export function resolveHubId(value?: string | null): string {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return HUBS[0].id;
  const hit =
    HUBS.find((h) => h.id === v) ||
    HUBS.find((h) => h.name.toLowerCase() === v) ||
    HUBS.find((h) => h.name.toLowerCase().split(' (')[0] === v.split(' (')[0]) ||
    HUBS.find((h) => v.includes(h.id));
  return (hit || HUBS[0]).id;
}

export const hubName = (id?: string | null) => HUBS.find((h) => h.id === id)?.name || id || '—';

export async function getHubSettings(hub_id: string): Promise<HubSettings> {
  if (!isDbReady()) return DEFAULT_SETTINGS(hub_id);
  try {
    const row = await selectOne<HubSettings>('hub_settings', { hub_id });
    return { ...DEFAULT_SETTINGS(hub_id), ...(row || {}) };
  } catch {
    return DEFAULT_SETTINGS(hub_id);
  }
}

export async function listHubs(): Promise<HubWithSettings[]> {
  let rows: HubSettings[] = [];
  if (isDbReady()) {
    try {
      rows = await select<HubSettings>('hub_settings');
    } catch {}
  }
  return HUBS.map((h) => ({
    ...h,
    fastMinutes: slaMinutes(h.instantSla),
    settings: { ...DEFAULT_SETTINGS(h.id), ...(rows.find((r) => r.hub_id === h.id) || {}) },
  }));
}

/** When the order must arrive: fast = now + hub minutes; scheduled = same-day slot. */
export function promiseTime(now: Date, deliveryType: 'instant' | 'scheduled', fastMinutes: number) {
  if (deliveryType === 'instant') return new Date(now.getTime() + fastMinutes * 60000);
  // Same-day site dispatch: by 8 PM India time if ordered before 4 PM, else 1 PM next day.
  const ist = new Date(now.getTime() + 330 * 60000);
  const day = ist.toISOString().slice(0, 10);
  const hour = ist.getUTCHours();
  const target = hour < 16 ? `${day}T20:00:00+05:30` : `${nextDay(day)}T13:00:00+05:30`;
  return new Date(target);
}

function nextDay(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
