/**
 * Small data layer for the panels.
 *
 * Production: Supabase (Postgres) through its REST API, using the service role key
 * on the server only. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 *
 * Local development without those keys: a JSON file at .data/panel-db.json,
 * so the panels can be tried on a laptop. It is never used in production.
 */
import { promises as fs } from 'fs';
import path from 'path';

export type Row = Record<string, any>;

export interface Query {
  eq?: Row;
  in?: Record<string, (string | number)[]>;
  gte?: Row;
  lte?: Row;
  order?: { column: string; ascending?: boolean };
  limit?: number;
}

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const dbMode = (): 'supabase' | 'file' | 'none' =>
  SUPABASE_URL && SERVICE_KEY ? 'supabase' : process.env.NODE_ENV !== 'production' ? 'file' : 'none';

export const isDbReady = () => dbMode() !== 'none';

/** Primary keys, used for upserts. */
const KEYS: Record<string, string[]> = {
  orders: ['id'],
  order_events: ['id'],
  quotes: ['id'],
  stock: ['hub_id', 'product_id'],
  stock_moves: ['id'],
  inwards: ['id'],
  staff: ['email'],
  hub_settings: ['hub_id'],
  product_overrides: ['product_id'],
  requests: ['id'],
};

// ───────────────────────── Supabase driver ─────────────────────────

function encodeQuery(q: Query = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q.eq || {})) p.append(k, `eq.${v}`);
  for (const [k, v] of Object.entries(q.in || {})) p.append(k, `in.(${v.map((x) => `"${String(x).replace(/"/g, '')}"`).join(',')})`);
  for (const [k, v] of Object.entries(q.gte || {})) p.append(k, `gte.${v}`);
  for (const [k, v] of Object.entries(q.lte || {})) p.append(k, `lte.${v}`);
  if (q.order) p.append('order', `${q.order.column}.${q.order.ascending ? 'asc' : 'desc'}`);
  if (q.limit) p.append('limit', String(q.limit));
  return p;
}

async function sb(method: string, table: string, params: URLSearchParams, body?: unknown, prefer?: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`, {
    method,
    headers: {
      apikey: SERVICE_KEY!,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Database error on ${table} (${res.status}): ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

// ───────────────────────── File driver (local only) ─────────────────────────

const FILE = path.join(process.cwd(), '.data', 'panel-db.json');
let fileLock: Promise<unknown> = Promise.resolve();

async function readFileDb(): Promise<Record<string, Row[]>> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8'));
  } catch {
    return {};
  }
}

async function withFileDb<T>(fn: (db: Record<string, Row[]>) => T | Promise<T>, write: boolean): Promise<T> {
  const run = fileLock.then(async () => {
    const db = await readFileDb();
    const out = await fn(db);
    if (write) {
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      await fs.writeFile(FILE, JSON.stringify(db, null, 1));
    }
    return out;
  });
  fileLock = run.catch(() => {});
  return run;
}

function matches(r: Row, q: Query = {}) {
  for (const [k, v] of Object.entries(q.eq || {})) if (String(r[k]) !== String(v)) return false;
  for (const [k, v] of Object.entries(q.in || {})) if (!v.map(String).includes(String(r[k]))) return false;
  for (const [k, v] of Object.entries(q.gte || {})) if (!(r[k] >= v)) return false;
  for (const [k, v] of Object.entries(q.lte || {})) if (!(r[k] <= v)) return false;
  return true;
}

const keyOf = (table: string, r: Row) => (KEYS[table] || ['id']).map((k) => String(r[k])).join('|');

// ───────────────────────── Public API ─────────────────────────

function assertReady() {
  if (!isDbReady()) throw new Error('Database is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
}

export async function select<T = Row>(table: string, q: Query = {}): Promise<T[]> {
  assertReady();
  if (dbMode() === 'supabase') {
    if (q.limit) return (await sb('GET', table, encodeQuery(q))) as T[];
    // Supabase sends at most 1,000 rows at a time, and one hub alone can stock 4,200 products
    const params = encodeQuery(q);
    const keys = (KEYS[table] || ['id']).map((k) => `${k}.asc`).join(',');
    params.set('order', params.has('order') ? `${params.get('order')},${keys}` : keys);
    params.set('limit', '1000');
    const all: T[] = [];
    for (;;) {
      params.set('offset', String(all.length));
      const part = (await sb('GET', table, params)) as T[];
      all.push(...part);
      if (part.length < 1000) return all;
    }
  }
  return withFileDb((db) => {
    let rows = (db[table] || []).filter((r) => matches(r, q));
    if (q.order) {
      const { column, ascending } = q.order;
      rows = [...rows].sort((a, b) => (a[column] > b[column] ? 1 : a[column] < b[column] ? -1 : 0) * (ascending ? 1 : -1));
    }
    if (q.limit) rows = rows.slice(0, q.limit);
    return rows as T[];
  }, false);
}

export async function selectOne<T = Row>(table: string, eq: Row): Promise<T | null> {
  const rows = await select<T>(table, { eq, limit: 1 });
  return rows[0] || null;
}

export async function insert<T = Row>(table: string, rows: Row | Row[]): Promise<T[]> {
  assertReady();
  const list = Array.isArray(rows) ? rows : [rows];
  if (!list.length) return [];
  if (dbMode() === 'supabase') return (await sb('POST', table, new URLSearchParams(), list, 'return=representation')) as T[];
  return withFileDb((db) => {
    db[table] = db[table] || [];
    db[table].push(...list);
    return list as T[];
  }, true);
}

export async function upsert<T = Row>(table: string, rows: Row | Row[]): Promise<T[]> {
  assertReady();
  const list = Array.isArray(rows) ? rows : [rows];
  if (!list.length) return [];
  if (dbMode() === 'supabase') {
    const p = new URLSearchParams({ on_conflict: (KEYS[table] || ['id']).join(',') });
    return (await sb('POST', table, p, list, 'resolution=merge-duplicates,return=representation')) as T[];
  }
  return withFileDb((db) => {
    db[table] = db[table] || [];
    for (const r of list) {
      const i = db[table].findIndex((x) => keyOf(table, x) === keyOf(table, r));
      if (i >= 0) db[table][i] = { ...db[table][i], ...r };
      else db[table].push(r);
    }
    return list as T[];
  }, true);
}

export async function update<T = Row>(table: string, eq: Row, patch: Row): Promise<T[]> {
  assertReady();
  if (dbMode() === 'supabase') return (await sb('PATCH', table, encodeQuery({ eq }), patch, 'return=representation')) as T[];
  return withFileDb((db) => {
    const out: Row[] = [];
    (db[table] || []).forEach((r, i) => {
      if (matches(r, { eq })) {
        db[table][i] = { ...r, ...patch };
        out.push(db[table][i]);
      }
    });
    return out as T[];
  }, true);
}

export async function remove(table: string, eq: Row): Promise<void> {
  assertReady();
  if (dbMode() === 'supabase') {
    await sb('DELETE', table, encodeQuery({ eq }));
    return;
  }
  await withFileDb((db) => {
    db[table] = (db[table] || []).filter((r) => !matches(r, { eq }));
  }, true);
}

export const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
