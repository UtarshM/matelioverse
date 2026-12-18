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
