'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Search, ArrowRightLeft, UserPlus } from 'lucide-react';
import { api, CategorySelect, downloadCsv, Empty, Kpi, Modal, ProductCell, Switch, useData, useMore, type PanelCategory } from './ui';
import { usePanel, type PanelHub } from './PanelShell';
import { MovesTable } from './HubScreens';
import { Bars } from './AdminScreens';
import {
  FLEET_TYPES, PAYMENT_LABEL, STATUS_LABEL, fleetLabel, fmtTime, istDay, rupee, type Order,
} from '@/lib/panel/constants';

const revenueOf = (o: Order) => (['cancelled', 'rejected', 'returned'].includes(o.status) ? 0 : Number(o.total) || 0);

// ───────────────────────── Catalogue ─────────────────────────

export function AdminCatalogue() {
  const { toast } = usePanel();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ q: '', category: '', changed: '', page: 1 });
  const url = `/api/panel/catalogue?${new URLSearchParams({ q: f.q, category: f.category, changed: f.changed, page: String(f.page) })}`;
  const { data, reload } = useData<{ products: any[]; found: number; page: number; pages: number; total: number; categories: PanelCategory[] }>(url);
  const [edit, setEdit] = useState<any | null>(null);
  const save = async (product_id: string, body: Record<string, unknown>, msg: string) => {
    try {
      await api('/api/panel/catalogue', { method: 'PATCH', body: { product_id, ...body } });
      toast(msg);
      reload();
      setEdit(null);
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <form onSubmit={(e) => { e.preventDefault(); setF({ ...f, q: q.trim(), page: 1 }); }} style={{ position: 'relative', flex: '1 1 300px', maxWidth: 420 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#a1a1aa' }} />
          <input className="mp-input" style={{ paddingLeft: 32 }} placeholder={`Search all ${data?.total?.toLocaleString('en-IN') || ''} products, press Enter`} value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <CategorySelect categories={data?.categories} value={f.category} onChange={(category) => setF({ ...f, category, page: 1 })} />
        <div className="mp-tabs">
          <button className={f.changed ? '' : 'on'} onClick={() => setF({ ...f, changed: '', page: 1 })}>All</button>
          <button className={f.changed ? 'on' : ''} onClick={() => setF({ ...f, changed: '1', page: 1 })}>Changed by us</button>
        </div>
        {(f.q || f.category) && <button className="mp-btn sm" onClick={() => { setQ(''); setF({ q: '', category: '', changed: '', page: 1 }); }}>Clear</button>}
        <span className="mp-spacer" />
        <span className="mp-small mp-muted">{data ? `${data.found.toLocaleString('en-IN')} products${f.q ? ` for "${f.q}"` : ''}` : 'Loading…'}</span>
      </div>
      <div className="mp-card mp-table-wrap">
        <table className="mp-table">
          <thead><tr><th>Product</th><th>Category</th><th>Unit</th><th className="num">MRP</th><th className="num">Price</th><th>Bulk tiers</th><th>Delivery</th><th>On sale</th><th></th></tr></thead>
          <tbody>
            {(data?.products || []).map((p) => {
              const price = p.override?.price ?? p.sellingPrice;
              const active = p.override?.active !== false;
              return (
                <tr key={p.id} style={active ? undefined : { opacity: 0.55 }}>
                  <td style={{ minWidth: 260 }}><ProductCell p={p} sub={`${p.brand}${p.isPrivateLabel ? ' · Own brand' : ''}`} /></td>
                  <td className="mp-small">{p.category}</td>
                  <td className="mp-small">{p.unit}</td>
                  <td className="num">{rupee(p.mrp)}</td>
                  <td className="num"><b className="mp-strong">{rupee(price)}</b>{p.override?.price ? <div className="mp-small" style={{ color: 'var(--o-dark)' }}>was {rupee(p.sellingPrice)}</div> : null}</td>
                  <td className="mp-small">{(p.bulkPricing || []).map((t: any) => `${t.minQty}+ @ ${rupee(t.pricePerUnit)}`).join(', ') || '—'}</td>
                  <td>{p.slaType === 'instant' ? <span className="mp-pill o plain">Fast</span> : <span className="mp-pill p plain">Scheduled</span>}</td>
                  <td><Switch on={active} label="On sale" onChange={(v) => save(p.id, { active: v }, v ? 'Back on sale' : 'Hidden from customers')} /></td>
                  <td><button className="mp-btn sm" onClick={() => setEdit(p)}>Price</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && !data.products.length && <Empty title="No products found" />}
      </div>
      {data && data.pages > 1 && (
        <div className="mp-row" style={{ marginTop: 12, justifyContent: 'center' }}>
          <button className="mp-btn" disabled={data.page <= 1} onClick={() => setF({ ...f, page: data.page - 1 })}>Previous</button>
          <span className="mp-small mp-muted">Page {data.page} of {data.pages}</span>
          <button className="mp-btn" disabled={data.page >= data.pages} onClick={() => setF({ ...f, page: data.page + 1 })}>Next</button>
        </div>
      )}
      {edit && <PriceModal p={edit} onClose={() => setEdit(null)} onSave={(price) => save(edit.id, { price }, price === null ? 'Back to catalogue price' : 'Price updated')} />}
    </>
  );
}

function PriceModal({ p, onClose, onSave }: { p: any; onClose: () => void; onSave: (price: number | null) => void }) {
  const [v, setV] = useState(String(p.override?.price ?? p.sellingPrice));
  return (
    <Modal title={`Price: ${p.name}`} onClose={onClose} footer={<>{p.override?.price ? <button className="mp-btn" onClick={() => onSave(null)}>Reset to {rupee(p.sellingPrice)}</button> : null}<span className="mp-spacer" /><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={!(Number(v) > 0) || Number(v) > p.mrp} onClick={() => onSave(Number(v))}>Save price</button></>}>
      <p className="mp-muted" style={{ marginTop: 0 }}>Catalogue price {rupee(p.sellingPrice)} · MRP {rupee(p.mrp)} · per {p.unit}. New orders use the price you set here.</p>
      <label className="mp-label">Selling price (₹, incl. GST)</label>
      <input className="mp-input" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, ''))} autoFocus />
      {Number(v) > p.mrp && <div className="mp-small" style={{ color: 'var(--bad)', marginTop: 6 }}>Higher than MRP — not allowed to charge above MRP.</div>}
    </Modal>
  );
}

// ───────────────────────── Stock (all hubs) ─────────────────────────

export function AdminStock() {
  const { hubs, toast } = usePanel();
  const { data, reload } = useData<{ products: any[]; stock: any[]; moves: any[]; categories: PanelCategory[] }>('/api/panel/stock?hub=all');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [stockedOnly, setStockedOnly] = useState(false);
  const [tab, setTab] = useState<'grid' | 'moves'>('grid');
  const [transfer, setTransfer] = useState<any | null>(null);
  const cells = useMemo(() => new Map((data?.stock || []).map((s) => [`${s.hub_id}|${s.product_id}`, s])), [data]);
  const rows = useMemo(() => {
    const stocked = new Set((data?.stock || []).map((s) => s.product_id));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (data?.products || []).filter((p) => {
      const text = `${p.name} ${p.brand} ${p.unit}`.toLowerCase();
      return (!category || p.category === category) && (!stockedOnly || stocked.has(p.id)) && words.every((w) => text.includes(w));
    });
  }, [data, q, category, stockedOnly]);
  const { shown, more } = useMore(rows, `${q}|${category}|${stockedOnly}`);
  if (!data) return <div className="mp-muted">Loading stock…</div>;
  const cell = (hub: string, pid: string) => cells.get(`${hub}|${pid}`);
  const lowCount = data.stock.filter((s) => s.on_hand > 0 && s.on_hand <= s.reorder_level).length;
  const outCount = data.stock.filter((s) => s.on_hand <= 0).length;

  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="Products" value={data.products.length.toLocaleString('en-IN')} delta={`${new Set(data.stock.map((s) => s.product_id)).size} stocked so far`} />
        <Kpi label="Stock lines (product × hub)" value={data.stock.length} />
        <Kpi label="Low stock lines" value={lowCount} tone={lowCount ? 'down' : undefined} />
        <Kpi label="Out of stock lines" value={outCount} tone={outCount ? 'down' : undefined} delta="Negative = count needed" />
      </div>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div className="mp-tabs"><button className={tab === 'grid' ? 'on' : ''} onClick={() => setTab('grid')}>Stock grid</button><button className={tab === 'moves' ? 'on' : ''} onClick={() => setTab('moves')}>Stock moves (all hubs)</button></div>
        {tab === 'grid' && <input className="mp-input" style={{ maxWidth: 300 }} placeholder="Filter products" value={q} onChange={(e) => setQ(e.target.value)} />}
        {tab === 'grid' && <CategorySelect categories={data.categories} value={category} onChange={setCategory} />}
        {tab === 'grid' && <div className="mp-tabs"><button className={stockedOnly ? '' : 'on'} onClick={() => setStockedOnly(false)}>All</button><button className={stockedOnly ? 'on' : ''} onClick={() => setStockedOnly(true)}>Stocked</button></div>}
        <span className="mp-spacer" />
        {tab === 'grid' && <button className="mp-btn" onClick={() => downloadCsv('matelio-stock.csv', rows.map((p) => ({ Product: p.name, Unit: p.unit, ...Object.fromEntries(hubs.map((h) => [h.name, cell(h.id, p.id)?.on_hand ?? 0])) })))}><Download /> Excel (CSV)</button>}
      </div>
      {tab === 'grid' ? (
        <div className="mp-card mp-table-wrap">
          <table className="mp-table">
            <thead><tr><th style={{ minWidth: 240 }}>Product</th>{hubs.map((h) => <th key={h.id} className="num">{h.name.split(' (')[0]}</th>)}<th className="num">Total</th><th></th></tr></thead>
            <tbody>
              {shown.map((p) => {
                let total = 0;
                return (
                  <tr key={p.id}>
                    <td><ProductCell p={p} sub={`${p.brand} · ${p.unit}`} /></td>
                    {hubs.map((h) => {
                      const s = cell(h.id, p.id);
                      const v = s?.on_hand ?? 0;
                      total += v;
                      const tone = !s ? 'var(--muted)' : v <= 0 ? 'var(--bad)' : v <= s.reorder_level ? 'var(--warn)' : 'var(--ink)';
                      return <td key={h.id} className="num" style={{ color: tone, fontWeight: s ? 700 : 400 }} title={s?.rack ? `Rack ${s.rack}` : 'Not stocked'}>{s ? v : '·'}</td>;
                    })}
                    <td className="num mp-strong">{total}</td>
                    <td><button className="mp-btn sm" onClick={() => setTransfer(p)}><ArrowRightLeft /> Move</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {more}
          {!rows.length && <Empty title="No products match" />}
        </div>
      ) : (
        <MovesTable moves={data.moves} showHub />
      )}
      {transfer && <TransferModal p={transfer} hubs={hubs} onClose={() => setTransfer(null)} onDone={() => { toast('Stock moved'); setTransfer(null); reload(); }} cell={cell} />}
    </>
  );
}

function TransferModal({ p, hubs, onClose, onDone, cell }: { p: any; hubs: PanelHub[]; onClose: () => void; onDone: () => void; cell: (h: string, p: string) => any }) {
  const [from, setFrom] = useState(hubs[0].id);
  const [to, setTo] = useState(hubs[1]?.id);
  const [qty, setQty] = useState('');
  const [err, setErr] = useState('');
  const go = async () => {
    try {
      await api('/api/panel/stock', { body: { action: 'transfer', hub_id: from, to_hub: to, product_id: p.id, qty: Number(qty) } });
      onDone();
    } catch (e: any) {
      setErr(e.message);
    }
  };
  return (
    <Modal title={`Move stock: ${p.name}`} onClose={onClose} footer={<><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={!Number(qty) || from === to} onClick={go}>Move</button></>}>
      <div className="mp-grid k3" style={{ gap: 12 }}>
        <div><label className="mp-label">From</label><select className="mp-select" value={from} onChange={(e) => setFrom(e.target.value)}>{hubs.map((h) => <option key={h.id} value={h.id}>{h.name} ({cell(h.id, p.id)?.on_hand ?? 0})</option>)}</select></div>
        <div><label className="mp-label">To</label><select className="mp-select" value={to} onChange={(e) => setTo(e.target.value)}>{hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>
        <div><label className="mp-label">Quantity ({p.unit})</label><input className="mp-input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} /></div>
      </div>
      {err && <div className="mp-banner warn" style={{ margin: '12px 0 0' }}>{err}</div>}
    </Modal>
  );
}

// ───────────────────────── Hubs ─────────────────────────

export function AdminHubs() {
  const { hubs } = usePanel();
  return <div className="mp-grid k2">{hubs.map((h) => <HubCard key={h.id} h={h} />)}</div>;
}

function HubCard({ h }: { h: PanelHub }) {
  const { toast, reloadMe } = usePanel();
  const [f, setF] = useState({ ...h.settings });
  const [busy, setBusy] = useState(false);
  const save = async (patch?: Record<string, unknown>) => {
    setBusy(true);
    try {
      await api('/api/panel/hubs', { method: 'PATCH', body: { hub_id: h.id, ...(patch || f) } });
      toast(`${h.name} saved`);
      reloadMe();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };
  const num = (k: keyof typeof f) => (
    <input className="mp-input" inputMode="numeric" value={String(f[k] ?? '')} onChange={(e) => setF({ ...f, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 })} />
  );
  return (
    <div className="mp-card">
      <div className="mp-card-h">
        <h2>{h.name}</h2>
        <span className="mp-sub">{h.fastMinutes} min fast promise</span>
        <div className="right">
          <span className="mp-small">Open</span>
          <Switch on={f.open} label={`${h.name} open`} onChange={(v) => { setF({ ...f, open: v }); save({ open: v }); }} />
        </div>
      </div>
      <div className="mp-card-b">
        <div className="mp-small mp-muted" style={{ marginBottom: 10 }}>{h.address} · {h.phone}</div>
        <div className="mp-row" style={{ marginBottom: 12 }}>
          <Switch on={f.fast_paused} label="Pause fast delivery" onChange={(v) => { setF({ ...f, fast_paused: v }); save({ fast_paused: v }); }} />
          <span>Pause fast delivery <span className="mp-small mp-muted">(rain, no vehicles)</span></span>
        </div>
        <div className="mp-grid k2" style={{ gap: 10 }}>
          <div><label className="mp-label">Delivery fee (₹)</label>{num('delivery_fee')}</div>
          <div><label className="mp-label">Free delivery above (₹)</label>{num('free_above')}</div>
          <div><label className="mp-label">Handling fee (₹)</label>{num('handling_fee')}</div>
          <div><label className="mp-label">Minimum order (₹, 0 = none)</label>{num('min_order')}</div>
          <div><label className="mp-label">Opening hours</label><input className="mp-input" value={f.hours || ''} onChange={(e) => setF({ ...f, hours: e.target.value })} /></div>
          <div><label className="mp-label">Hub manager</label><input className="mp-input" value={f.manager_name || ''} onChange={(e) => setF({ ...f, manager_name: e.target.value })} /></div>
          <div><label className="mp-label">Manager phone</label><input className="mp-input" value={f.manager_phone || ''} onChange={(e) => setF({ ...f, manager_phone: e.target.value })} /></div>
        </div>
        <div className="mp-row end" style={{ marginTop: 12 }}><button className="mp-btn primary" disabled={busy} onClick={() => save()}>Save {h.name}</button></div>
      </div>
    </div>
  );
}

// ───────────────────────── Payments ─────────────────────────

export function AdminPayments() {
  const { hubName } = usePanel();
  const [days, setDays] = useState(30);
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?days=${days}`, 30000);
  const orders = data?.orders || [];
  const paid = orders.filter((o) => o.payment_status === 'paid');
  const cash = paid.filter((o) => o.payment_method === 'cod').reduce((s, o) => s + (Number(o.paid_amount) || 0), 0);
  const upi = paid.filter((o) => o.payment_method === 'upi').reduce((s, o) => s + (Number(o.paid_amount) || 0), 0);
  const unpaid = orders.filter((o) => o.status === 'delivered' && o.payment_status !== 'paid');
  const short = paid.filter((o) => (Number(o.paid_amount) || 0) < o.total);
  const byDay = useMemo(() => {
    const m = new Map<string, { cash: number; upi: number }>();
    for (const o of paid) {
      const d = istDay(o.delivered_at || o.updated_at || o.created_at);
      const c = m.get(d) || { cash: 0, upi: 0 };
      if (o.payment_method === 'upi') c.upi += Number(o.paid_amount) || 0;
      else c.cash += Number(o.paid_amount) || 0;
      m.set(d, c);
    }
    return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [paid]);
  const byDriver = useMemo(() => {
    const m = new Map<string, { name: string; cash: number; upi: number; n: number }>();
    for (const o of paid) {
      const k = o.dispatch?.driver_phone || fleetLabel(o.dispatch?.fleet);
      const c = m.get(k) || { name: `${o.dispatch?.driver_name || fleetLabel(o.dispatch?.fleet)}${o.dispatch?.driver_phone ? ` · ${o.dispatch.driver_phone}` : ''}`, cash: 0, upi: 0, n: 0 };
      if (o.payment_method === 'upi') c.upi += Number(o.paid_amount) || 0;
      else c.cash += Number(o.paid_amount) || 0;
      c.n++;
      m.set(k, c);
    }
    return Array.from(m.values()).sort((a, b) => b.cash - a.cash);
  }, [paid]);

  return (
    <>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <select className="mp-select" style={{ width: 140 }} value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={1}>Today</option><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select>
      </div>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="Collected" value={rupee(cash + upi)} delta={`${paid.length} orders`} />
        <Kpi label="Cash" value={rupee(cash)} />
        <Kpi label="UPI" value={rupee(upi)} />
        <Kpi label="Delivered, not paid" value={unpaid.length} delta={rupee(unpaid.reduce((s, o) => s + o.total, 0))} tone={unpaid.length ? 'down' : 'up'} />
      </div>
      <div className="mp-grid k2" style={{ marginBottom: 16 }}>
        <div className="mp-card mp-table-wrap">
          <div className="mp-card-h"><h2>By day</h2></div>
          <table className="mp-table"><thead><tr><th>Day</th><th className="num">Cash</th><th className="num">UPI</th><th className="num">Total</th></tr></thead>
            <tbody>{byDay.map(([d, v]) => <tr key={d}><td>{d}</td><td className="num">{rupee(v.cash)}</td><td className="num">{rupee(v.upi)}</td><td className="num mp-strong">{rupee(v.cash + v.upi)}</td></tr>)}</tbody></table>
          {!byDay.length && <Empty title="No payments yet" />}
        </div>
        <div className="mp-card mp-table-wrap">
          <div className="mp-card-h"><h2>By driver</h2><span className="mp-sub">Cash each driver should hand over</span></div>
          <table className="mp-table"><thead><tr><th>Driver</th><th className="num">Orders</th><th className="num">Cash</th><th className="num">UPI</th></tr></thead>
            <tbody>{byDriver.map((d, i) => <tr key={i}><td>{d.name}</td><td className="num">{d.n}</td><td className="num mp-strong">{rupee(d.cash)}</td><td className="num">{rupee(d.upi)}</td></tr>)}</tbody></table>
          {!byDriver.length && <Empty title="No payments yet" />}
        </div>
      </div>
      <div className="mp-card mp-table-wrap">
        <div className="mp-card-h"><h2>To follow up</h2><span className="mp-sub">Delivered without payment, or paid less than the total</span></div>
        <table className="mp-table"><thead><tr><th>Order</th><th>Delivered</th><th>Customer</th><th>Hub</th><th className="num">Total</th><th className="num">Paid</th><th>Method</th></tr></thead>
          <tbody>{[...unpaid, ...short].map((o) => <tr key={o.id}><td><Link className="mp-strong" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.id}</Link></td><td className="mp-small">{fmtTime(o.delivered_at)}</td><td>{o.customer_name} · {o.phone}</td><td>{hubName(o.hub_id)}</td><td className="num">{rupee(o.total)}</td><td className="num" style={{ color: 'var(--bad)' }}>{rupee(o.paid_amount)}</td><td>{PAYMENT_LABEL[o.payment_method]}</td></tr>)}</tbody></table>
        {!unpaid.length && !short.length && <Empty title="Nothing to follow up" />}
      </div>
    </>
  );
}

// ───────────────────────── Reports ─────────────────────────

export function AdminReports() {
  const { hubs, hubName } = usePanel();
  const [days, setDays] = useState(30);
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?days=${days}&limit=5000`);
  const orders = data?.orders || [];
  const good = orders.filter((o) => revenueOf(o) > 0);
  const gmv = good.reduce((s, o) => s + revenueOf(o), 0);
  const delivered = orders.filter((o) => o.status === 'delivered');
  const ontime = delivered.filter((o) => (o.delivered_at || '') <= o.promise_at).length;
  const mins = (a?: string | null, b?: string | null) => (a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 60000 : null);
  const avg = (vals: (number | null)[]) => { const v = vals.filter((x): x is number => x !== null && x >= 0); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null; };
  const tAccept = avg(orders.map((o) => mins(o.created_at, o.accepted_at)));
  const tPack = avg(orders.map((o) => mins(o.accepted_at, o.packed_at)));
  const tDispatch = avg(orders.map((o) => mins(o.packed_at, o.dispatched_at)));
  const tDeliver = avg(orders.map((o) => mins(o.dispatched_at, o.delivered_at)));
  const dayList = Array.from({ length: Math.min(days, 90) }, (_, i) => istDay(new Date(Date.now() - (Math.min(days, 90) - 1 - i) * 86400000)));
  const dayRows = dayList.map((d) => { const os = orders.filter((o) => istDay(o.created_at) === d); return { Day: d, Orders: os.length, Revenue: os.reduce((s, o) => s + revenueOf(o), 0), Cancelled: os.filter((o) => o.status === 'cancelled').length }; });
  const hubRows = hubs.map((h) => { const os = orders.filter((o) => o.hub_id === h.id); const g = os.filter((o) => revenueOf(o) > 0); const dl = os.filter((o) => o.status === 'delivered'); return { Hub: h.name, Orders: os.length, Revenue: g.reduce((s, o) => s + revenueOf(o), 0), 'Avg order': g.length ? Math.round(g.reduce((s, o) => s + revenueOf(o), 0) / g.length) : 0, 'On-time %': dl.length ? Math.round((dl.filter((o) => (o.delivered_at || '') <= o.promise_at).length / dl.length) * 100) : '' }; }).sort((a, b) => b.Revenue - a.Revenue);
  const prod = new Map<string, { Product: string; Brand: string; Units: number; Revenue: number; Orders: number }>();
  for (const o of good) for (const i of o.items) { const q = i.picked ?? i.qty; const c = prod.get(i.id) || { Product: i.name, Brand: i.brand || '', Units: 0, Revenue: 0, Orders: 0 }; c.Units += q; c.Revenue += q * i.price; c.Orders++; prod.set(i.id, c); }
  const prodRows = Array.from(prod.values()).sort((a, b) => b.Revenue - a.Revenue);
  const reasons = new Map<string, number>();
  for (const o of orders.filter((o) => ['cancelled', 'rejected', 'failed', 'returned'].includes(o.status))) reasons.set(`${STATUS_LABEL[o.status]}: ${o.reason || 'no reason'}`, (reasons.get(`${STATUS_LABEL[o.status]}: ${o.reason || 'no reason'}`) || 0) + 1);
  const firstOrder = new Map<string, string>();
  for (const o of [...orders].reverse()) if (!firstOrder.has(o.phone)) firstOrder.set(o.phone, o.id);
  const newCust = good.filter((o) => firstOrder.get(o.phone) === o.id).length;

  return (
    <>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div className="mp-tabs">{[7, 30, 90, 365].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d === 365 ? '1 year' : `${d} days`}</button>)}</div>
        <span className="mp-small mp-muted">{data ? `${orders.length} orders` : 'Loading…'}</span>
      </div>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="Revenue (GMV)" value={rupee(gmv)} delta={`${good.length} orders`} />
        <Kpi label="Average order value" value={rupee(good.length ? gmv / good.length : 0)} />
        <Kpi label="On-time delivery" value={delivered.length ? `${Math.round((ontime / delivered.length) * 100)}%` : '—'} delta={`${ontime} of ${delivered.length} delivered`} />
        <Kpi label="New vs returning orders" value={`${newCust} / ${good.length - newCust}`} />
      </div>
      <div className="mp-card" style={{ marginBottom: 16 }}>
        <div className="mp-card-h"><h2>Revenue by day</h2><div className="right"><button className="mp-btn sm" onClick={() => downloadCsv(`matelio-sales-by-day-${days}d.csv`, dayRows)}><Download /> CSV</button></div></div>
        <div className="mp-card-b"><Bars values={dayRows.map((r) => r.Revenue)} labels={dayRows.map((r, i) => (i % Math.ceil(dayRows.length / 10) === 0 ? r.Day.slice(5) : ''))} format={(v, i) => `${dayRows[i].Day}: ${rupee(v)}, ${dayRows[i].Orders} orders`} /></div>
      </div>
      <div className="mp-grid k2" style={{ marginBottom: 16 }}>
        <ReportTable title="Sales by hub" rows={hubRows} file="matelio-sales-by-hub" money={['Revenue', 'Avg order']} />
        <div className="mp-card">
          <div className="mp-card-h"><h2>Operations: average minutes</h2></div>
          <div className="mp-card-b">
            <div className="mp-stat-line"><span>Order placed → accepted</span><b>{tAccept ?? '—'} min</b></div>
            <div className="mp-stat-line"><span>Accepted → packed (pick + pack)</span><b>{tPack ?? '—'} min</b></div>
            <div className="mp-stat-line"><span>Packed → left hub</span><b>{tDispatch ?? '—'} min</b></div>
            <div className="mp-stat-line"><span>Left hub → delivered</span><b>{tDeliver ?? '—'} min</b></div>
            <div className="mp-label" style={{ marginTop: 16 }}>Cancellations and problems</div>
            {Array.from(reasons.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([r, n]) => <div key={r} className="mp-stat-line"><span className="mp-small">{r}</span><b>{n}</b></div>)}
            {!reasons.size && <span className="mp-muted mp-small">None in this period.</span>}
          </div>
        </div>
      </div>
      <ReportTable title="Sales by product" rows={prodRows} file="matelio-sales-by-product" money={['Revenue']} />
      <div style={{ height: 16 }} />
      <ReportTable title="Fleet used" rows={FLEET_TYPES.map((f) => ({ Fleet: f.label, Orders: orders.filter((o) => o.dispatch?.fleet === f.id).length }))} file="matelio-fleet" money={[]} />
    </>
  );
}

function ReportTable({ title, rows, file, money }: { title: string; rows: Record<string, any>[]; file: string; money: string[] }) {
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  return (
    <div className="mp-card mp-table-wrap">
      <div className="mp-card-h"><h2>{title}</h2><div className="right"><button className="mp-btn sm" disabled={!rows.length} onClick={() => downloadCsv(`${file}.csv`, rows)}><Download /> CSV</button></div></div>
      <table className="mp-table">
        <thead><tr>{cols.map((c, i) => <th key={c} className={i ? 'num' : ''}>{c}</th>)}</tr></thead>
        <tbody>{rows.slice(0, 50).map((r, k) => <tr key={k}>{cols.map((c, i) => <td key={c} className={i ? 'num' : ''}>{money.includes(c) ? rupee(r[c]) : String(r[c] ?? '')}</td>)}</tr>)}</tbody>
      </table>
      {!rows.length && <Empty title="No data in this period" />}
    </div>
  );
}

// ───────────────────────── Support & requests ─────────────────────────

export function AdminRequests() {
  const { toast } = usePanel();
  const { data, reload } = useData<{ requests: any[] }>('/api/panel/requests', 60000);
  const setStatus = async (id: string, status: string) => {
    try {
      await api('/api/panel/requests', { method: 'PATCH', body: { id, status } });
      toast('Updated');
      reload();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const rows = data?.requests || [];
  const open = rows.filter((r) => r.status !== 'done');
  return (
    <>
      <div className="mp-grid k3" style={{ marginBottom: 16 }}>
        <Kpi accent label="Open requests" value={open.length} />
        <Kpi label="Due within 7 days" value={open.filter((r) => daysLeft(r.at) <= 7).length} tone="down" delta="Google Play: delete within 30 days" />
        <Kpi label="Done" value={rows.length - open.length} />
      </div>
      <div className="mp-card mp-table-wrap">
        <div className="mp-card-h"><h2>Account deletion requests</h2><span className="mp-sub">From the app (Profile → Delete account) and the website</span></div>
        <table className="mp-table">
          <thead><tr><th>Received</th><th>Email</th><th>Mobile</th><th>From</th><th>Reason</th><th>Days left</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="mp-small">{fmtTime(r.at)}</td>
                <td>{r.email || '—'}</td>
                <td>{r.phone || '—'}</td>
                <td>{r.source}</td>
                <td className="mp-small">{r.reason || ''}</td>
                <td>{r.status === 'done' ? '—' : <span className={`mp-pill ${daysLeft(r.at) <= 7 ? 'r' : 'a'}`}>{daysLeft(r.at)} days</span>}</td>
                <td>
                  <select className="mp-select" style={{ width: 140 }} value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>
                    <option value="open">Open</option><option value="in_progress">In progress</option><option value="done">Done</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title="No requests" />}
      </div>
      <p className="mp-small mp-muted">To delete a customer: find their orders in Orders and Customers by phone or email, keep invoices you must keep by law, then mark the request done.</p>
    </>
  );
}

const daysLeft = (at: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(at).getTime()) / 86400000));

// ───────────────────────── Staff & audit ─────────────────────────

export function AdminStaff() {
  const { hubs, hubName, toast, session } = usePanel();
  const { data, reload } = useData<{ staff: any[] }>('/api/panel/staff');
  const { data: audit } = useData<{ events: any[]; moves: any[] }>('/api/panel/activity');
  const [tab, setTab] = useState<'staff' | 'audit'>('staff');
  const [f, setF] = useState({ email: '', name: '', role: 'hub', hub_id: hubs[0]?.id });
  const save = async (body: Record<string, unknown>, msg: string) => {
    try {
      await api('/api/panel/staff', { body });
      toast(msg);
      reload();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <>
      <div className="mp-tabs" style={{ marginBottom: 14 }}>
        <button className={tab === 'staff' ? 'on' : ''} onClick={() => setTab('staff')}>Staff</button>
        <button className={tab === 'audit' ? 'on' : ''} onClick={() => setTab('audit')}>Audit log</button>
      </div>
      {tab === 'staff' ? (
        <div className="mp-grid side">
          <div className="mp-card mp-table-wrap">
            <table className="mp-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Hub</th><th>Access</th></tr></thead>
              <tbody>
                {(data?.staff || []).map((s) => (
                  <tr key={s.email}>
                    <td className="mp-strong">{s.name}</td>
                    <td>{s.email}{s.fromEnv && <div className="mp-small mp-muted">Set in server settings</div>}</td>
                    <td>{s.role === 'admin' ? <span className="mp-pill o plain">Head office admin</span> : <span className="mp-pill p plain">Hub staff</span>}</td>
                    <td>{s.role === 'hub' ? hubName(s.hub_id) : 'All hubs'}</td>
                    <td>{s.fromEnv || s.email === session.email ? <span className="mp-pill g">Active</span> : <Switch on={s.active} label="Access" onChange={(v) => save({ ...s, active: v }, v ? 'Access given' : 'Access removed')} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mp-card">
            <div className="mp-card-h"><h2>Add staff</h2></div>
            <div className="mp-card-b">
              <div className="mp-field"><label className="mp-label">Name</label><input className="mp-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
              <div className="mp-field"><label className="mp-label">Email (they sign in with a code sent here)</label><input className="mp-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
              <div className="mp-field"><label className="mp-label">Role</label><select className="mp-select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="hub">Hub staff (one hub only)</option><option value="admin">Head office admin (everything)</option></select></div>
              {f.role === 'hub' && <div className="mp-field"><label className="mp-label">Hub</label><select className="mp-select" value={f.hub_id} onChange={(e) => setF({ ...f, hub_id: e.target.value })}>{hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>}
              <button className="mp-btn primary" style={{ width: '100%' }} disabled={!f.email || !f.name} onClick={() => save({ ...f, active: true }, 'Staff added').then(() => setF({ ...f, email: '', name: '' }))}><UserPlus /> Add staff member</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="mp-grid k2">
          <div className="mp-card mp-table-wrap">
            <div className="mp-card-h"><h2>Order changes</h2></div>
            <table className="mp-table"><thead><tr><th>When</th><th>Order</th><th>Change</th><th>By</th></tr></thead>
              <tbody>{(audit?.events || []).map((e) => <tr key={e.id}><td className="mp-small">{fmtTime(e.at)}</td><td><Link className="mp-strong" href={`/admin/orders/${encodeURIComponent(e.order_id)}`}>{e.order_id}</Link></td><td className="mp-small">{e.from_status === e.to_status ? 'Note' : `${STATUS_LABEL[e.from_status as keyof typeof STATUS_LABEL] || 'Placed'} → ${STATUS_LABEL[e.to_status as keyof typeof STATUS_LABEL] || e.to_status}`}{e.note ? <div className="mp-muted">{e.note}</div> : null}</td><td className="mp-small">{e.actor}</td></tr>)}</tbody></table>
          </div>
          <MovesTable moves={audit?.moves || []} showHub />
        </div>
      )}
    </>
  );
}
