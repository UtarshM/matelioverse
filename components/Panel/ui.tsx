'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { STATUS_LABEL, type OrderStatus } from '@/lib/panel/constants';

/** fetch → JSON, throwing the server's message on failure. */
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const err: any = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data as T;
}

/** Loads a URL, optionally refreshing every `every` ms. */
export function useData<T = any>(url: string | null, every?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const load = () =>
      api<T>(url)
        .then((d) => alive && (setData(d), setError(null)))
        .catch((e) => alive && setError(e.message))
        .finally(() => alive && setLoading(false));
    load();
    const t = every ? setInterval(load, every) : null;
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, [url, every, tick]);
  return { data, error, loading, reload: () => setTick((n) => n + 1) };
}

export function StatusPill({ status }: { status: OrderStatus | string }) {
  return <span className={`mp-pill s-${status}`}>{STATUS_LABEL[status as OrderStatus] || status}</span>;
}

/** Live countdown to the promised time: green → amber (≤ 20 min) → red (late). */
export function Countdown({ to, done }: { to: string; done?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [done]);
  if (done) return null;
  const mins = Math.round((new Date(to).getTime() - now) / 60000);
  const cls = mins < 0 ? 'late' : mins <= 20 ? 'soon' : 'ok';
  const abs = Math.abs(mins);
  const txt = abs >= 120 ? `${Math.floor(abs / 60)}h ${abs % 60}m` : `${abs}m`;
  return <span className={`mp-clock ${cls}`}>{mins < 0 ? `${txt} late` : `${txt} left`}</span>;
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="mp-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`mp-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mp-modal-h">
          <h3>{title}</h3>
          <button className="mp-btn ghost sm" style={{ marginLeft: 'auto' }} onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="mp-modal-b">{children}</div>
        {footer && <div className="mp-modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mp-empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

export function Kpi({ label, value, delta, tone, accent }: { label: string; value: React.ReactNode; delta?: string; tone?: 'up' | 'down'; accent?: boolean }) {
  return (
    <div className={`mp-card mp-kpi ${accent ? 'accent' : ''}`}>
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      {delta && <div className={`d ${tone || ''}`}>{delta}</div>}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className={`mp-switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

/** Downloads rows as a CSV file that opens in Excel. */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Short beep for new orders (no audio file needed). */
export function beep() {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.25].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.22);
    });
  } catch {}
}

/** Shows a long list 50 rows at a time. Give it `key` when the filter changes to start again. */
export function useMore<T>(rows: T[], resetOn: string) {
  const [state, setState] = useState({ key: resetOn, n: 50 });
  const n = state.key === resetOn ? state.n : 50;
  const more = rows.length > n && (
    <div style={{ padding: 14, textAlign: 'center' }}>
      <button className="mp-btn" onClick={() => setState({ key: resetOn, n: n + 100 })}>Show more ({(rows.length - n).toLocaleString('en-IN')} left)</button>
    </div>
  );
  return { shown: rows.slice(0, n), more };
}

export interface PanelCategory { slug: string; name: string; count: number }

export function CategorySelect({ categories, value, onChange }: { categories?: PanelCategory[]; value: string; onChange: (v: string) => void }) {
  return (
    <select className="mp-select" aria-label="Category" style={{ maxWidth: 240 }} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All categories</option>
      {(categories || []).map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
    </select>
  );
}

/** Picture, name and the line under it, as in every product table. */
export function ProductCell({ p, sub }: { p: { name: string; image?: string }; sub: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.image ? <img src={p.image} alt="" width={44} height={44} loading="lazy" style={{ width: 44, height: 44, objectFit: 'contain', flex: 'none', borderRadius: 8, background: '#fff', border: '1px solid var(--line-2)' }} /> : null}
      <div><b className="mp-strong">{p.name}</b><div className="mp-small mp-muted">{sub}</div></div>
    </div>
  );
}

interface Pickable { id: string; name: string; brand: string; unit: string; image: string }

/** Type to find one product. A plain drop-down is too long for the whole catalogue. */
export function ProductPicker({ products, value, onChange }: { products: Pickable[]; value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState('');
  const chosen = value ? products.find((p) => p.id === value) : null;
  if (chosen) {
    return (
      <div className="mp-row" style={{ flexWrap: 'nowrap' }}>
        <ProductCell p={chosen} sub={`${chosen.brand} · ${chosen.unit}`} />
        <span className="mp-spacer" />
        <button className="mp-btn ghost sm" onClick={() => { onChange(''); setQ(''); }}>Change</button>
      </div>
    );
  }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = q.trim().length < 2 ? [] : products.filter((p) => { const t = `${p.name} ${p.brand} ${p.unit}`.toLowerCase(); return words.every((w) => t.includes(w)); });
  return (
    <div>
      <input className="mp-input" placeholder="Type a product name or brand" aria-label="Find a product" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length >= 2 && (
        <div className="mp-card" style={{ maxHeight: 230, overflowY: 'auto', marginTop: 6 }}>
          {hits.slice(0, 30).map((p) => (
            <button key={p.id} type="button" onClick={() => onChange(p.id)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', border: 0, borderBottom: '1px solid var(--line-2)', background: 'transparent', cursor: 'pointer' }}>
              <ProductCell p={p} sub={`${p.brand} · ${p.unit}`} />
            </button>
          ))}
          {hits.length > 30 && <div className="mp-small mp-muted" style={{ padding: 10 }}>{hits.length - 30} more. Type another word to narrow it down.</div>}
          {!hits.length && <div className="mp-small mp-muted" style={{ padding: 10 }}>No product found</div>}
        </div>
      )}
    </div>
  );
}
