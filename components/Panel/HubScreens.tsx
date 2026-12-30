'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Volume2, VolumeX, Plus, Trash2, Search } from 'lucide-react';
import { api, beep, CategorySelect, Countdown, Empty, Kpi, Modal, ProductCell, ProductPicker, StatusPill, Switch, useData, useMore, type PanelCategory } from './ui';
import { usePanel } from './PanelShell';
import { useHub } from './useHub';
import {
  BOARD_STATUSES, STATUS_LABEL, fleetLabel, fmtTime, istDay, rackCompare, rupee, stockReasonLabel,
  type Order,
} from '@/lib/panel/constants';

// ───────────────────────── Order queue (board) ─────────────────────────

export function HubQueue() {
  const hub = useHub();
  const { hubs, toast } = usePanel();
  const { data, error } = useData<{ orders: Order[] }>(`/api/panel/orders?hub=${hub}&days=3`, 10000);
  const [sound, setSound] = useState(true);
  const seen = useRef<Set<string> | null>(null);

  const orders = data?.orders || [];
  useEffect(() => {
    if (!data) return;
    const ids = new Set(orders.filter((o) => o.status === 'new').map((o) => o.id));
    if (seen.current) {
      const fresh = Array.from(ids).filter((id) => !seen.current!.has(id));
      if (fresh.length) {
        if (sound) beep();
        toast(`${fresh.length} new order${fresh.length > 1 ? 's' : ''}!`);
      }
    }
    seen.current = ids;
  }, [data]); // eslint-disable-line

  // Alarm every minute while an order waits more than 5 minutes for acceptance.
  useEffect(() => {
    const t = setInterval(() => {
      const waiting = orders.some((o) => o.status === 'new' && Date.now() - new Date(o.created_at).getTime() > 5 * 60000);
      if (waiting && sound) beep();
    }, 60000);
    return () => clearInterval(t);
  }, [orders, sound]);

  const today = istDay(new Date());
  const todays = orders.filter((o) => istDay(o.created_at) === today);
  const open = orders.filter((o) => BOARD_STATUSES.includes(o.status));
  const late = open.filter((o) => new Date(o.promise_at).getTime() < Date.now());
  const attention = orders.filter((o) => o.status === 'failed' || o.status === 'rejected');
  const settings = hubs.find((h) => h.id === hub)?.settings;

  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi label="Orders today" value={todays.length} accent />
        <Kpi label="Open now" value={open.length} />
        <Kpi label="Late" value={late.length} delta={late.length ? 'Past promised time' : 'All on time'} tone={late.length ? 'down' : 'up'} />
        <Kpi label="Delivered today" value={todays.filter((o) => o.status === 'delivered').length} />
      </div>

      <div className="mp-row" style={{ marginBottom: 12 }}>
        {settings && !settings.open && <span className="mp-pill r">Hub is closed: customers can't order</span>}
        {settings?.fast_paused && <span className="mp-pill a">Fast delivery paused</span>}
        <span className="mp-spacer" />
        <span className="mp-small mp-muted">Refreshes every 10 s{error ? ` · ${error}` : ''}</span>
        <button className="mp-btn sm" onClick={() => { setSound(!sound); if (!sound) beep(); }}>{sound ? <Volume2 /> : <VolumeX />} {sound ? 'Sound on' : 'Sound off'}</button>
      </div>

      {attention.length > 0 && (
        <div className="mp-card" style={{ marginBottom: 14, borderColor: '#f3c6c6' }}>
          <div className="mp-card-h"><h2>Needs attention</h2></div>
          <div className="mp-card-b mp-row">
            {attention.map((o) => (
              <Link key={o.id} href={`/hub/orders/${encodeURIComponent(o.id)}`} className="mp-ocard" style={{ minWidth: 240, margin: 0 }}>
                <div className="mp-row"><span className="id">{o.id}</span><StatusPill status={o.status} /></div>
                <div className="meta">{o.reason}</div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mp-board">
        {BOARD_STATUSES.map((st) => {
          const list = open.filter((o) => o.status === st).sort((a, b) => a.promise_at.localeCompare(b.promise_at));
          return (
            <div key={st} className="mp-col">
              <div className="mp-col-h"><StatusPill status={st} /><span className="n">{list.length}</span></div>
              {list.map((o) => <OrderCard key={o.id} o={o} />)}
              {!list.length && <div className="mp-small mp-muted" style={{ padding: 8 }}>Nothing here</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function OrderCard({ o }: { o: Order }) {
  const units = o.items.reduce((s, i) => s + i.qty, 0);
  const fresh = o.status === 'new';
  return (
    <Link href={`/hub/orders/${encodeURIComponent(o.id)}`} className={`mp-ocard ${fresh ? 'fresh' : ''}`}>
      <div className="mp-row" style={{ gap: 6 }}>
        <span className="id">{o.id.replace(/^MAT-/, '')}</span>
        <span className="mp-spacer" />
        <Countdown to={o.promise_at} />
      </div>
      <div className="meta">{o.items.length} items · {units} units · {rupee(o.total)}</div>
      <div className="meta">{o.delivery_type === 'instant' ? 'Fast' : 'Scheduled'} · {o.customer_name}</div>
      {o.dispatch && <div className="meta">{fleetLabel(o.dispatch.fleet)} {o.dispatch.vehicle_no || ''}</div>}
    </Link>
  );
}

// ───────────────────────── Stock ─────────────────────────

interface StockData {
  products: { id: string; name: string; brand: string; category: string; unit: string; image: string; slaType: string }[];
  stock: { product_id: string; on_hand: number; rack: string | null; reorder_level: number }[];
  moves: { id: string; at: string; hub_id?: string; product_name: string; qty: number; reason: string; actor: string; note?: string; balance?: number; ref?: string }[];
  categories: PanelCategory[];
}

export function HubStock() {
  const hub = useHub();
  const { toast } = usePanel();
  const { data, reload } = useData<StockData>(`/api/panel/stock?hub=${hub}`);
  const { data: openOrders } = useData<{ orders: Order[] }>(`/api/panel/orders?hub=${hub}&status=new,accepted,picking&days=7`);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'stocked' | 'low' | 'out' | 'norack'>('all');
  const [category, setCategory] = useState('');
  const [edit, setEdit] = useState<null | { mode: 'adjust' | 'count' | 'rack'; id: string }>(null);
  const [tab, setTab] = useState<'stock' | 'moves'>('stock');

  const held = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of openOrders?.orders || []) for (const i of o.items) m.set(i.id, (m.get(i.id) || 0) + i.qty);
    return m;
  }, [openOrders]);

  const rows = useMemo(() => {
    if (!data) return [];
    const rowOf = new Map(data.stock.map((s) => [s.product_id, s]));
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return data.products
      .filter((p) => !category || p.category === category)
      .map((p) => {
        const s = rowOf.get(p.id);
        const on = s?.on_hand ?? 0;
        const h = held.get(p.id) || 0;
        return { ...p, stocked: !!s, on, held: h, free: on - h, rack: s?.rack || null, reorder: s?.reorder_level ?? 10 };
      })
      .filter((r) => { const t = `${r.name} ${r.brand} ${r.unit} ${r.rack || ''}`.toLowerCase(); return words.every((w) => t.includes(w)); })
      .filter((r) => (filter === 'all' ? true : !r.stocked ? false : filter === 'low' ? r.on > 0 && r.on <= r.reorder : filter === 'out' ? r.on <= 0 : filter === 'norack' ? !r.rack : true))
      .sort((a, b) => rackCompare(a.rack, b.rack) || a.name.localeCompare(b.name));
  }, [data, held, q, filter, category]);
  const { shown, more } = useMore(rows, `${q}|${filter}|${category}`);

  if (!data) return <div className="mp-muted">Loading stock…</div>;
  const low = data.stock.filter((x) => x.on_hand > 0 && x.on_hand <= x.reorder_level).length;
  const out = data.stock.filter((x) => x.on_hand <= 0).length;
  const current = edit ? rows.find((r) => r.id === edit.id) || null : null;

  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi label="Products" value={data.products.length.toLocaleString('en-IN')} delta={`${data.stock.length} stocked at this hub`} accent />
        <Kpi label="Low stock" value={low} tone={low ? 'down' : undefined} delta="At or below reorder level" />
        <Kpi label="Out of stock" value={out} tone={out ? 'down' : undefined} />
        <Kpi label="Without rack code" value={data.stock.filter((s) => !s.rack).length} delta="Give each a rack for pick lists" />
      </div>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div className="mp-tabs">
          <button className={tab === 'stock' ? 'on' : ''} onClick={() => setTab('stock')}>Stock</button>
          <button className={tab === 'moves' ? 'on' : ''} onClick={() => setTab('moves')}>Stock moves</button>
        </div>
        {tab === 'stock' && (
          <>
            <div className="mp-tabs">
              {(['all', 'stocked', 'low', 'out', 'norack'] as const).map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{{ all: 'All', stocked: 'Stocked', low: 'Low', out: 'Out', norack: 'No rack' }[f]}</button>)}
            </div>
            <CategorySelect categories={data.categories} value={category} onChange={setCategory} />
            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#a1a1aa' }} />
              <input className="mp-input" style={{ paddingLeft: 32 }} placeholder="Search product or rack" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </>
        )}
        <span className="mp-spacer" />
        <Link className="mp-btn primary" href="/hub/inward"><Plus /> Goods received</Link>
      </div>

      {tab === 'stock' ? (
        <div className="mp-card mp-table-wrap">
          <table className="mp-table">
            <thead><tr><th>Rack</th><th>Product</th><th className="num">On hand</th><th className="num">Held for orders</th><th className="num">Free to sell</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="mp-mono"><b>{r.rack || '—'}</b></td>
                  <td><ProductCell p={r} sub={`${r.brand} · ${r.unit}`} /></td>
                  <td className="num mp-strong">{r.on}</td>
                  <td className="num">{r.held || ''}</td>
                  <td className="num">{r.free}</td>
                  <td>{!r.stocked ? <span className="mp-pill plain" style={{ background: '#f0f0f2' }}>Not stocked</span> : r.on <= 0 ? <span className="mp-pill r">Out</span> : r.on <= r.reorder ? <span className="mp-pill a">Low</span> : <span className="mp-pill g">OK</span>}</td>
                  <td>
                    <div className="mp-row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      <button className="mp-btn sm" onClick={() => setEdit({ mode: 'count', id: r.id })}>Count</button>
                      <button className="mp-btn sm" onClick={() => setEdit({ mode: 'adjust', id: r.id })}>Adjust</button>
                      <button className="mp-btn sm" onClick={() => setEdit({ mode: 'rack', id: r.id })}>Rack</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {more}
          {!rows.length && <Empty title="No products match" />}
        </div>
      ) : (
        <MovesTable moves={data.moves} />
      )}

      {edit && current && <StockEdit hub={hub} mode={edit.mode} row={current} onClose={() => setEdit(null)} onDone={(m) => { toast(m); setEdit(null); reload(); }} />}
    </>
  );
}

export function MovesTable({ moves, showHub }: { moves: (StockData['moves'][number] & { hub_id?: string })[]; showHub?: boolean }) {
  const { hubName } = usePanel();
  return (
    <div className="mp-card mp-table-wrap">
      <table className="mp-table">
        <thead><tr><th>When</th>{showHub && <th>Hub</th>}<th>Product</th><th>Reason</th><th className="num">Change</th><th className="num">Balance</th><th>By</th><th>Ref / note</th></tr></thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id}>
              <td className="mp-small">{fmtTime(m.at)}</td>
              {showHub && <td>{hubName(m.hub_id)}</td>}
              <td>{m.product_name}</td>
              <td>{stockReasonLabel(m.reason)}</td>
              <td className="num" style={{ color: m.qty < 0 ? 'var(--bad)' : 'var(--ok)', fontWeight: 700 }}>{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
              <td className="num">{m.balance ?? ''}</td>
              <td className="mp-small">{m.actor}</td>
              <td className="mp-small">{[m.ref, m.note].filter(Boolean).join(' · ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!moves.length && <Empty title="No stock moves yet" />}
    </div>
  );
}

function StockEdit({ hub, mode, row, onClose, onDone }: { hub: string; mode: 'adjust' | 'count' | 'rack'; row: any; onClose: () => void; onDone: (msg: string) => void }) {
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('damaged');
  const [note, setNote] = useState('');
  const [rack, setRack] = useState(row.rack || '');
  const [reorder, setReorder] = useState(String(row.reorder));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      const body: any = { hub_id: hub, product_id: row.id, action: mode, note };
      if (mode === 'count') body.counted = Number(qty);
      if (mode === 'adjust') Object.assign(body, { qty: Number(qty), reason });
      if (mode === 'rack') Object.assign(body, { rack, reorder_level: Number(reorder) });
      await api('/api/panel/stock', { body });
      onDone(mode === 'rack' ? 'Rack saved' : 'Stock updated');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const title = { count: 'Stock count', adjust: 'Adjust stock', rack: 'Rack location' }[mode];
  return (
    <Modal title={`${title}: ${row.name}`} onClose={onClose} footer={<><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={busy} onClick={save}>Save</button></>}>
      {mode === 'count' && (
        <>
          <p className="mp-muted" style={{ marginTop: 0 }}>The system says <b>{row.on}</b> {row.unit}. Count what is on the rack and enter it; the difference is logged.</p>
          <label className="mp-label">Counted quantity</label>
          <input className="mp-input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} autoFocus />
          {qty !== '' && Number(qty) !== row.on && <div className="mp-small" style={{ marginTop: 6, color: 'var(--warn)' }}>Difference: {Number(qty) - row.on > 0 ? '+' : ''}{Number(qty) - row.on}</div>}
        </>
      )}
      {mode === 'adjust' && (
        <div className="mp-grid k2" style={{ gap: 12 }}>
          <div><label className="mp-label">Reason</label><select className="mp-select" value={reason} onChange={(e) => setReason(e.target.value)}><option value="damaged">Damaged (−)</option><option value="lost">Lost / missing (−)</option><option value="found">Found (+)</option><option value="returned">Returned by customer (+)</option></select></div>
          <div><label className="mp-label">Quantity</label><input className="mp-input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} autoFocus /></div>
        </div>
      )}
      {mode === 'rack' && (
        <div className="mp-grid k2" style={{ gap: 12 }}>
          <div><label className="mp-label">Rack code</label><input className="mp-input mp-mono" placeholder="A-03-2" value={rack} onChange={(e) => setRack(e.target.value.toUpperCase())} autoFocus /><div className="mp-small mp-muted" style={{ marginTop: 4 }}>Aisle-Rack-Level, e.g. A-03-2</div></div>
          <div><label className="mp-label">Reorder level</label><input className="mp-input" inputMode="numeric" value={reorder} onChange={(e) => setReorder(e.target.value.replace(/\D/g, ''))} /><div className="mp-small mp-muted" style={{ marginTop: 4 }}>Warn when stock falls to this</div></div>
        </div>
      )}
      {mode !== 'rack' && (<><label className="mp-label" style={{ marginTop: 12 }}>Note (optional)</label><input className="mp-input" value={note} onChange={(e) => setNote(e.target.value)} /></>)}
      {err && <div className="mp-banner warn" style={{ margin: '12px 0 0' }}>{err}</div>}
    </Modal>
  );
}

// ───────────────────────── Goods received (inward) ─────────────────────────

export function HubInward() {
  const hub = useHub();
  const { toast } = usePanel();
  const { data: stock } = useData<StockData>(`/api/panel/stock?hub=${hub}`);
  const { data: list, reload } = useData<{ inwards: any[] }>(`/api/panel/inwards?hub=${hub}`);
  const blank = { product_id: '', expected: '', received: '', damaged: '', rack: '' };
  const [f, setF] = useState({ supplier: '', invoice_no: '', vehicle: '', note: '' });
  const [lines, setLines] = useState([{ ...blank }]);
  const [busy, setBusy] = useState(false);
  const products = stock?.products || [];
  const rackOf = (id: string) => stock?.stock.find((s) => s.product_id === id)?.rack || '';

  const save = async () => {
    setBusy(true);
    try {
      await api('/api/panel/inwards', { body: { hub_id: hub, ...f, items: lines } });
      toast('Goods received — stock updated');
      setF({ supplier: '', invoice_no: '', vehicle: '', note: '' });
      setLines([{ ...blank }]);
      reload();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mp-grid">
      <div className="mp-card">
        <div className="mp-card-h"><h2>Record a delivery received</h2><span className="mp-sub">From a supplier, plant or another hub. Stock goes up by received minus damaged.</span></div>
        <div className="mp-card-b">
          <div className="mp-grid k3" style={{ gap: 12 }}>
            <div><label className="mp-label">Supplier *</label><input className="mp-input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} placeholder="e.g. UltraTech dealer, Sanand" /></div>
            <div><label className="mp-label">Supplier invoice no.</label><input className="mp-input" value={f.invoice_no} onChange={(e) => setF({ ...f, invoice_no: e.target.value })} /></div>
            <div><label className="mp-label">Vehicle no.</label><input className="mp-input" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} /></div>
          </div>
          <div className="mp-table-wrap" style={{ marginTop: 14 }}>
            <table className="mp-table">
              <thead><tr><th style={{ minWidth: 260 }}>Product</th><th>Expected</th><th>Received *</th><th>Damaged</th><th>Put away at rack</th><th></th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <ProductPicker products={products} value={l.product_id} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, product_id: v, rack: x.rack || rackOf(v) } : x)))} />
                    </td>
                    {(['expected', 'received', 'damaged'] as const).map((k) => (
                      <td key={k}><input className="mp-input" style={{ width: 90 }} inputMode="numeric" value={(l as any)[k]} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: e.target.value.replace(/\D/g, '') } : x)))} /></td>
                    ))}
                    <td><input className="mp-input mp-mono" style={{ width: 110 }} placeholder="A-03-2" value={l.rack} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, rack: e.target.value.toUpperCase() } : x)))} /></td>
                    <td><button className="mp-btn ghost sm" aria-label="Remove line" onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : [{ ...blank }])}><Trash2 /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lines.some((l) => l.expected && l.received && Number(l.received) < Number(l.expected)) && <div className="mp-banner warn" style={{ margin: '10px 0 0' }}>Some products arrived short of the invoice. Note it against the supplier's bill.</div>}
          <div className="mp-row" style={{ marginTop: 12 }}>
            <button className="mp-btn" onClick={() => setLines([...lines, { ...blank }])}><Plus /> Add product</button>
            <input className="mp-input" style={{ flex: 1, minWidth: 200 }} placeholder="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            <button className="mp-btn primary" disabled={busy || !f.supplier || !lines.some((l) => l.product_id && Number(l.received) > 0)} onClick={save}>Save and add to stock</button>
          </div>
        </div>
      </div>

      <div className="mp-card">
        <div className="mp-card-h"><h2>Recent deliveries received</h2></div>
        <div className="mp-table-wrap">
          <table className="mp-table">
            <thead><tr><th>When</th><th>Ref</th><th>Supplier</th><th>Invoice</th><th>Products</th><th>By</th></tr></thead>
            <tbody>
              {(list?.inwards || []).map((g) => (
                <tr key={g.id}>
                  <td className="mp-small">{fmtTime(g.at)}</td>
                  <td className="mp-mono">{g.id}</td>
                  <td>{g.supplier}{g.vehicle ? <div className="mp-small mp-muted">{g.vehicle}</div> : null}</td>
                  <td>{g.invoice_no || '—'}</td>
                  <td className="mp-small">{g.items.map((i: any) => `${i.name} +${i.received - i.damaged}${i.damaged ? ` (${i.damaged} damaged)` : ''}`).join('; ')}</td>
                  <td className="mp-small">{g.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list?.inwards?.length && <Empty title="Nothing received yet" />}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Shift summary ─────────────────────────

export function HubSummary() {
  const hub = useHub();
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?hub=${hub}&days=2`, 30000);
  const { data: stock } = useData<StockData>(`/api/panel/stock?hub=${hub}`);
  if (!data) return <div className="mp-muted">Loading…</div>;
  const today = istDay(new Date());
  const t = data.orders.filter((o) => istDay(o.created_at) === today);
  const delivered = data.orders.filter((o) => o.delivered_at && istDay(o.delivered_at) === today);
  const lateDelivered = delivered.filter((o) => o.delivered_at! > o.promise_at);
  const toDispatch = t.filter((o) => o.dispatched_at).map((o) => (new Date(o.dispatched_at!).getTime() - new Date(o.created_at).getTime()) / 60000);
  const avg = toDispatch.length ? Math.round(toDispatch.reduce((a, b) => a + b, 0) / toDispatch.length) : null;
  const byDriver = new Map<string, { name: string; cash: number; upi: number; count: number }>();
  for (const o of delivered) {
    const k = o.dispatch?.driver_phone || o.dispatch?.fleet || 'Unknown';
    const cur = byDriver.get(k) || { name: o.dispatch?.driver_name || fleetLabel(o.dispatch?.fleet), cash: 0, upi: 0, count: 0 };
    if (o.payment_method === 'upi') cur.upi += Number(o.paid_amount) || 0;
    else cur.cash += Number(o.paid_amount) || 0;
    cur.count++;
    byDriver.set(k, cur);
  }
  const outIds = new Set((stock?.stock || []).filter((s) => s.on_hand <= 0).map((s) => s.product_id));
  const outItems = (stock?.products || []).filter((p) => outIds.has(p.id));

  return (
    <div className="mp-grid">
      <div className="mp-grid k4">
        <Kpi label="Orders received today" value={t.length} accent />
        <Kpi label="Delivered today" value={delivered.length} delta={lateDelivered.length ? `${lateDelivered.length} late` : 'All on time'} tone={lateDelivered.length ? 'down' : 'up'} />
        <Kpi label="Cancelled / rejected" value={t.filter((o) => ['cancelled', 'rejected'].includes(o.status)).length} />
        <Kpi label="Avg. order → dispatch" value={avg === null ? '—' : `${avg} min`} />
      </div>
      <div className="mp-grid k2">
        <div className="mp-card">
          <div className="mp-card-h"><h2>Cash to hand over</h2><span className="mp-sub">Collected by each driver today</span></div>
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead><tr><th>Driver / fleet</th><th className="num">Orders</th><th className="num">Cash</th><th className="num">UPI</th></tr></thead>
              <tbody>{Array.from(byDriver.values()).map((d, i) => <tr key={i}><td>{d.name}</td><td className="num">{d.count}</td><td className="num mp-strong">{rupee(d.cash)}</td><td className="num">{rupee(d.upi)}</td></tr>)}</tbody>
            </table>
            {!byDriver.size && <Empty title="No deliveries yet today" />}
          </div>
        </div>
        <div className="mp-card">
          <div className="mp-card-h"><h2>Out of stock</h2><span className="mp-sub">{outItems.length} products</span></div>
          <div className="mp-card-b">
            {outItems.slice(0, 25).map((p) => <div key={p.id} className="mp-stat-line"><span>{p.name}</span><span className="mp-pill r">Out</span></div>)}
            {!outItems.length && <span className="mp-muted">Nothing is out of stock.</span>}
          </div>
        </div>
      </div>
      <div className="mp-card">
        <div className="mp-card-h"><h2>Today's orders</h2></div>
        <div className="mp-table-wrap">
          <table className="mp-table">
            <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th className="num">Total</th><th>Status</th></tr></thead>
            <tbody>{t.map((o) => <tr key={o.id}><td><Link href={`/hub/orders/${encodeURIComponent(o.id)}`} className="mp-strong">{o.id}</Link></td><td className="mp-small">{fmtTime(o.created_at, false)}</td><td>{o.customer_name}</td><td className="num">{rupee(o.total)}</td><td><StatusPill status={o.status} /></td></tr>)}</tbody>
          </table>
          {!t.length && <Empty title="No orders today yet" />}
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Hub settings ─────────────────────────

export function HubSettingsScreen() {
  const hub = useHub();
  const { hubs, toast, reloadMe, session } = usePanel();
  const h = hubs.find((x) => x.id === hub);
  if (!h) return null;
  const set = async (patch: Record<string, unknown>, msg: string) => {
    try {
      await api('/api/panel/hubs', { method: 'PATCH', body: { hub_id: hub, ...patch } });
      toast(msg);
      reloadMe();
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <div className="mp-grid k2">
      <div className="mp-card">
        <div className="mp-card-h"><h2>{h.name} hub</h2></div>
        <div className="mp-card-b">
          <div className="mp-row" style={{ padding: '10px 0', borderBottom: '1px dashed var(--line)' }}>
            <div style={{ flex: 1 }}><b className="mp-strong">Hub open</b><div className="mp-small mp-muted">When closed, customers can't order from this hub.</div></div>
            <Switch on={h.settings.open} label="Hub open" onChange={(v) => set({ open: v }, v ? 'Hub opened' : 'Hub closed')} />
          </div>
          <div className="mp-row" style={{ padding: '10px 0' }}>
            <div style={{ flex: 1 }}><b className="mp-strong">Pause fast delivery</b><div className="mp-small mp-muted">e.g. heavy rain or no vehicles. New orders become same-day scheduled.</div></div>
            <Switch on={h.settings.fast_paused} label="Pause fast delivery" onChange={(v) => set({ fast_paused: v }, v ? 'Fast delivery paused' : 'Fast delivery back on')} />
          </div>
        </div>
      </div>
      <div className="mp-card">
        <div className="mp-card-h"><h2>Hub details</h2>{session.role === 'admin' && <div className="right"><Link className="mp-btn sm" href="/admin/hubs">Edit in Admin</Link></div>}</div>
        <div className="mp-card-b">
          <dl className="mp-dl">
            <dt>Address</dt><dd>{h.address}</dd>
            <dt>Phone</dt><dd>{h.phone}</dd>
            <dt>Fast promise</dt><dd>{h.fastMinutes} minutes</dd>
            <dt>Hours</dt><dd>{h.settings.hours}</dd>
            <dt>Delivery fee</dt><dd>{rupee(h.settings.delivery_fee)} below {rupee(h.settings.free_above)}, handling {rupee(h.settings.handling_fee)}</dd>
            <dt>Minimum order</dt><dd>{h.settings.min_order ? rupee(h.settings.min_order) : 'None'}</dd>
            <dt>Manager</dt><dd>{h.settings.manager_name || '—'} {h.settings.manager_phone || ''}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

