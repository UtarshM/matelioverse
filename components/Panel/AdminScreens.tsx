'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, Search, Phone, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { api, Countdown, downloadCsv, Empty, Kpi, Modal, StatusPill, useData } from './ui';
import { usePanel } from './PanelShell';
import {
  BOARD_STATUSES, OPEN_STATUSES, PAYMENT_LABEL, QUOTE_STATUSES, QUOTE_STATUS_LABEL, STATUS_LABEL, FLEET_TYPES,
  fleetLabel, fmtTime, istDay, rupee, type Order, type OrderStatus,
} from '@/lib/panel/constants';

const revenueOf = (o: Order) => (['cancelled', 'rejected', 'returned'].includes(o.status) ? 0 : Number(o.total) || 0);
const istHour = (iso: string) => new Date(new Date(iso).getTime() + 330 * 60000).getUTCHours();

// ───────────────────────── Dashboard ─────────────────────────

export function AdminDashboard() {
  const { hubs, hubName } = usePanel();
  const [hub, setHub] = useState('all');
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?days=31&hub=${hub}`, 15000);
  const { data: q } = useData<{ quotes: any[] }>('/api/panel/quotes', 60000);
  if (!data) return <div className="mp-muted">Loading dashboard…</div>;

  const orders = data.orders;
  const now = new Date();
  const today = istDay(now);
  const yest = istDay(new Date(now.getTime() - 86400000));
  const nowMinutes = (now.getTime() + 330 * 60000) % 86400000;
  const tOrders = orders.filter((o) => istDay(o.created_at) === today);
  const yOrders = orders.filter((o) => istDay(o.created_at) === yest && (new Date(o.created_at).getTime() + 330 * 60000) % 86400000 <= nowMinutes);
  const tRev = tOrders.reduce((s, o) => s + revenueOf(o), 0);
  const yRev = yOrders.reduce((s, o) => s + revenueOf(o), 0);
  const valid = tOrders.filter((o) => revenueOf(o) > 0);
  const aov = valid.length ? tRev / valid.length : 0;
  const open = orders.filter((o) => BOARD_STATUSES.includes(o.status));
  const late = open.filter((o) => new Date(o.promise_at) < now).sort((a, b) => a.promise_at.localeCompare(b.promise_at));
  const attention = orders.filter((o) => o.status === 'rejected' || o.status === 'failed');
  const quotesToday = (q?.quotes || []).filter((x) => istDay(x.created_at) === today).length;
  const delta = (a: number, b: number, money = false) => {
    if (!b) return a ? 'New today' : 'Same as yesterday';
    const p = Math.round(((a - b) / b) * 100);
    return `${p >= 0 ? '+' : ''}${p}% vs yesterday${money ? '' : ` (${b})`}`;
  };

  const byHour = Array.from({ length: 24 }, (_, h) => tOrders.filter((o) => istHour(o.created_at) === h).length);
  const days = Array.from({ length: 30 }, (_, i) => istDay(new Date(now.getTime() - (29 - i) * 86400000)));
  const revDays = days.map((d) => orders.filter((o) => istDay(o.created_at) === d).reduce((s, o) => s + revenueOf(o), 0));
  const prodMap = new Map<string, { name: string; rev: number; qty: number }>();
  for (const o of orders) if (revenueOf(o)) for (const i of o.items) {
    const c = prodMap.get(i.id) || { name: i.name, rev: 0, qty: 0 };
    c.rev += i.price * (i.picked ?? i.qty);
    c.qty += i.picked ?? i.qty;
    prodMap.set(i.id, c);
  }
  const topProducts = Array.from(prodMap.values()).sort((a, b) => b.rev - a.rev).slice(0, 8);

  return (
    <>
      <div className="mp-row" style={{ marginBottom: 14 }}>
        <select className="mp-select" style={{ width: 220 }} value={hub} onChange={(e) => setHub(e.target.value)} aria-label="Hub">
          <option value="all">All hubs</option>
          {hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
        <span className="mp-small mp-muted">Live · refreshes every 15 s · India time</span>
      </div>

      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="Revenue today (GMV)" value={rupee(tRev)} delta={delta(tRev, yRev, true)} />
        <Kpi label="Orders today" value={tOrders.length} delta={delta(tOrders.length, yOrders.length)} tone={tOrders.length >= yOrders.length ? 'up' : 'down'} />
        <Kpi label="Average order value" value={rupee(aov)} />
        <Kpi label="Late right now" value={late.length} delta={`${tOrders.filter((o) => o.status === 'cancelled').length} cancelled today · ${quotesToday} quotes`} tone={late.length ? 'down' : 'up'} />
      </div>

      <div className="mp-card" style={{ marginBottom: 16 }}>
        <div className="mp-card-h"><h2>Live order board</h2><span className="mp-sub">Open orders across {hub === 'all' ? 'all hubs' : hubName(hub)}</span><div className="right"><Link className="mp-btn sm" href="/admin/orders">All orders</Link></div></div>
        <div className="mp-card-b mp-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
          {BOARD_STATUSES.map((s) => (
            <Link key={s} href={`/admin/orders?status=${s}`} className="mp-card" style={{ padding: 14 }}>
              <StatusPill status={s} />
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--ink)', marginTop: 6 }}>{open.filter((o) => o.status === s).length}</div>
            </Link>
          ))}
        </div>
      </div>

      {(late.length > 0 || attention.length > 0) && (
        <div className="mp-card" style={{ marginBottom: 16, borderColor: '#f3c6c6' }}>
          <div className="mp-card-h"><h2>Needs action</h2><span className="mp-sub">Late, rejected by a hub, or failed delivery</span></div>
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead><tr><th>Order</th><th>Hub</th><th>Customer</th><th>Status</th><th>Time</th><th>Reason</th></tr></thead>
              <tbody>
                {[...attention, ...late].slice(0, 12).map((o) => (
                  <tr key={o.id} className="click" onClick={() => (location.href = `/admin/orders/${encodeURIComponent(o.id)}`)}>
                    <td className="mp-strong">{o.id}</td><td>{hubName(o.hub_id)}</td><td>{o.customer_name}</td><td><StatusPill status={o.status} /></td>
                    <td>{BOARD_STATUSES.includes(o.status) ? <Countdown to={o.promise_at} /> : fmtTime(o.updated_at || o.created_at)}</td><td className="mp-small">{o.reason || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mp-grid k2" style={{ marginBottom: 16 }}>
        <div className="mp-card">
          <div className="mp-card-h"><h2>Orders by hour, today</h2></div>
          <div className="mp-card-b">
            <Bars values={byHour} labels={byHour.map((_, h) => (h % 3 === 0 ? `${h}` : ''))} format={(v, i) => `${i}:00 – ${v} orders`} />
          </div>
        </div>
        <div className="mp-card">
          <div className="mp-card-h"><h2>Revenue, last 30 days</h2></div>
          <div className="mp-card-b">
            <Bars values={revDays} labels={days.map((d, i) => (i % 5 === 4 ? d.slice(8) : ''))} format={(v, i) => `${days[i]}: ${rupee(v)}`} />
          </div>
        </div>
      </div>

      <div className="mp-grid k2">
        <div className="mp-card">
          <div className="mp-card-h"><h2>Hub health</h2><div className="right"><Link className="mp-btn sm" href="/admin/hubs">Manage hubs</Link></div></div>
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead><tr><th>Hub</th><th>State</th><th className="num">Waiting</th><th className="num">Late</th><th className="num">Today</th></tr></thead>
              <tbody>
                {hubs.map((h) => (
                  <tr key={h.id}>
                    <td className="mp-strong">{h.name}</td>
                    <td>{!h.settings.open ? <span className="mp-pill r">Closed</span> : h.settings.fast_paused ? <span className="mp-pill a">Fast paused</span> : <span className="mp-pill g">Open</span>}</td>
                    <td className="num">{open.filter((o) => o.hub_id === h.id && o.status === 'new').length}</td>
                    <td className="num">{late.filter((o) => o.hub_id === h.id).length}</td>
                    <td className="num">{tOrders.filter((o) => o.hub_id === h.id).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="mp-card">
          <div className="mp-card-h"><h2>Top products, 30 days</h2></div>
          <div className="mp-card-b">
            {topProducts.map((p) => (
              <div key={p.name} className="mp-hbar"><span className="n" title={p.name}>{p.name}</span><span className="t"><i style={{ width: `${(p.rev / topProducts[0].rev) * 100}%` }} /></span><span className="v">{rupee(p.rev)}</span></div>
            ))}
            {!topProducts.length && <span className="mp-muted">No sales yet.</span>}
          </div>
        </div>
      </div>
    </>
  );
}

export function Bars({ values, labels, format }: { values: number[]; labels: string[]; format: (v: number, i: number) => string }) {
  const max = Math.max(1, ...values);
  return (
    <>
      <div className="mp-bars">{values.map((v, i) => <div key={i} className="b" style={{ height: `${(v / max) * 100}%` }} title={format(v, i)} />)}</div>
      <div className="mp-bars-x">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
    </>
  );
}

// ───────────────────────── Orders ─────────────────────────

const ORDER_TABS: { id: string; label: string; statuses: OrderStatus[] }[] = [
  { id: 'open', label: 'Open', statuses: OPEN_STATUSES },
  ...BOARD_STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s], statuses: [s] })),
  { id: 'delivered', label: 'Delivered', statuses: ['delivered'] },
  { id: 'problems', label: 'Rejected / failed', statuses: ['rejected', 'failed'] },
  { id: 'closed', label: 'Cancelled / returned', statuses: ['cancelled', 'returned'] },
  { id: 'all', label: 'All', statuses: [] },
];

export function AdminOrders({ initialStatus }: { initialStatus?: string }) {
  const { hubs, hubName } = usePanel();
  const router = useRouter();
  const [tab, setTab] = useState(ORDER_TABS.some((t) => t.id === initialStatus) ? initialStatus! : 'open');
  const [hub, setHub] = useState('all');
  const [days, setDays] = useState(30);
  const [q, setQ] = useState('');
  const [pay, setPay] = useState('all');
  const statuses = ORDER_TABS.find((t) => t.id === tab)!.statuses;
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?days=${days}&hub=${hub}&status=${statuses.join(',')}`, 20000);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.orders || [])
      .filter((o) => pay === 'all' || o.payment_method === pay || (pay === 'unpaid' && o.payment_status !== 'paid' && o.status === 'delivered'))
      .filter((o) => !s || `${o.id} ${o.customer_name} ${o.phone} ${o.gstin || ''} ${o.business_name || ''}`.toLowerCase().includes(s));
  }, [data, q, pay]);

  const exportCsv = () =>
    downloadCsv(`matelio-orders-${istDay(new Date())}.csv`, rows.map((o) => ({
      'Order ID': o.id, 'Placed (IST)': fmtTime(o.created_at), Hub: hubName(o.hub_id), Status: STATUS_LABEL[o.status], Customer: o.customer_name, Phone: o.phone, Email: o.email || '',
      Business: o.business_name || '', GSTIN: o.gstin || '', Address: o.address, Items: o.items.map((i) => `${i.name} x ${i.picked ?? i.qty}`).join('; '), Subtotal: o.subtotal,
      'Delivery fee': o.delivery_fee, 'Handling fee': o.handling_fee, Total: o.total, Payment: PAYMENT_LABEL[o.payment_method], 'Payment status': o.payment_status, 'Paid amount': o.paid_amount ?? '',
      Fleet: o.dispatch ? fleetLabel(o.dispatch.fleet) : '', Driver: o.dispatch?.driver_name || '', 'Driver phone': o.dispatch?.driver_phone || '', Vehicle: o.dispatch?.vehicle_no || '', 'Delivered (IST)': o.delivered_at ? fmtTime(o.delivered_at) : '',
    })));

  return (
    <>
      <div className="mp-tabs" style={{ marginBottom: 12 }}>
        {ORDER_TABS.map((t) => <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#a1a1aa' }} />
          <input className="mp-input" style={{ paddingLeft: 32 }} placeholder="Order ID, name, phone, GSTIN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="mp-select" style={{ width: 170 }} value={hub} onChange={(e) => setHub(e.target.value)} aria-label="Hub"><option value="all">All hubs</option>{hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
        <select className="mp-select" style={{ width: 160 }} value={pay} onChange={(e) => setPay(e.target.value)} aria-label="Payment"><option value="all">Any payment</option><option value="cod">Cash</option><option value="upi">UPI</option><option value="unpaid">Delivered, not paid</option></select>
        <select className="mp-select" style={{ width: 140 }} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period"><option value={1}>Today</option><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option></select>
        <span className="mp-spacer" />
        <span className="mp-small mp-muted">{rows.length} orders · {rupee(rows.reduce((s, o) => s + revenueOf(o), 0))}</span>
        <button className="mp-btn" onClick={exportCsv} disabled={!rows.length}><Download /> Excel (CSV)</button>
      </div>
      <div className="mp-card mp-table-wrap">
        <table className="mp-table">
          <thead><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Hub</th><th className="num">Items</th><th className="num">Total</th><th>Payment</th><th>Status</th><th>Promise</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="click" onClick={() => router.push(`/admin/orders/${encodeURIComponent(o.id)}`)}>
                <td className="mp-strong">{o.id}</td>
                <td className="mp-small">{fmtTime(o.created_at)}</td>
                <td>{o.customer_name}<div className="mp-small mp-muted">{o.business_name || `+91 ${o.phone}`}</div></td>
                <td>{hubName(o.hub_id)}</td>
                <td className="num">{o.items.length}</td>
                <td className="num mp-strong">{rupee(o.total)}</td>
                <td><span className="mp-small">{o.payment_method === 'upi' ? 'UPI' : 'Cash'}</span> {o.payment_status === 'paid' ? <span className="mp-pill g plain">Paid</span> : null}</td>
                <td><StatusPill status={o.status} /></td>
                <td>{BOARD_STATUSES.includes(o.status) ? <Countdown to={o.promise_at} /> : <span className="mp-small mp-muted">{o.delivery_type === 'instant' ? 'Fast' : 'Scheduled'}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title={data ? 'No orders match' : 'Loading…'}>{data ? 'Try another tab, hub or period.' : null}</Empty>}
      </div>
    </>
  );
}

// ───────────────────────── Quotes (BOQ) ─────────────────────────

export function AdminQuotes() {
  const { data, reload } = useData<{ quotes: any[] }>('/api/panel/quotes', 30000);
  const [status, setStatus] = useState('all');
  const [open, setOpen] = useState<any | null>(null);
  const rows = (data?.quotes || []).filter((x) => status === 'all' || x.status === status);
  const counts = (s: string) => (data?.quotes || []).filter((x) => x.status === s).length;
  const won = (data?.quotes || []).filter((x) => x.status === 'won');
  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="New quote requests" value={counts('new')} delta="Call them first" />
        <Kpi label="Quote sent, waiting" value={counts('quote_sent')} />
        <Kpi label="Won" value={won.length} delta={rupee(won.reduce((s, x) => s + (Number(x.quoted_total) || 0), 0))} tone="up" />
        <Kpi label="Lost" value={counts('lost')} />
      </div>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div className="mp-tabs">
          <button className={status === 'all' ? 'on' : ''} onClick={() => setStatus('all')}>All</button>
          {QUOTE_STATUSES.map((s) => <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{QUOTE_STATUS_LABEL[s]} ({counts(s)})</button>)}
        </div>
      </div>
      <div className="mp-card mp-table-wrap">
        <table className="mp-table">
          <thead><tr><th>Quote</th><th>Received</th><th>Customer</th><th>Project / city</th><th>Materials</th><th className="num">Quoted</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.id} className="click" onClick={() => setOpen(x)}>
                <td className="mp-strong">{x.id}</td>
                <td className="mp-small">{fmtTime(x.created_at)}</td>
                <td>{x.name}<div className="mp-small mp-muted">{x.company || `+91 ${x.phone}`}</div></td>
                <td>{x.project || '—'}<div className="mp-small mp-muted">{x.city || ''}</div></td>
                <td className="mp-small">{(x.items || []).slice(0, 3).map((i: any) => `${i.material} (${i.quantity} ${i.unit})`).join(', ')}{x.items?.length > 3 ? ` +${x.items.length - 3}` : ''}</td>
                <td className="num">{x.quoted_total ? rupee(x.quoted_total) : '—'}</td>
                <td><span className={`mp-pill ${x.status === 'won' ? 'g' : x.status === 'lost' ? 'r' : x.status === 'new' ? 'o' : 'a'}`}>{QUOTE_STATUS_LABEL[x.status]}</span>{x.order_id ? <div className="mp-small mp-muted">{x.order_id}</div> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title="No quote requests here" />}
      </div>
      {open && <QuoteModal quote={open} onClose={() => setOpen(null)} onSaved={() => { reload(); setOpen(null); }} />}
    </>
  );
}

function QuoteModal({ quote, onClose, onSaved }: { quote: any; onClose: () => void; onSaved: () => void }) {
  const { toast, hubs } = usePanel();
  const [status, setStatus] = useState(quote.status);
  const [total, setTotal] = useState(quote.quoted_total ?? '');
  const [note, setNote] = useState(quote.staff_note || '');
  const [convert, setConvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/panel/quotes/${encodeURIComponent(quote.id)}`, { method: 'PATCH', body: { status, quoted_total: total, staff_note: note } });
      toast('Quote saved');
      onSaved();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };
  const wa = `https://wa.me/91${quote.phone}?text=${encodeURIComponent(`Hello ${quote.name}, this is Matelio about your material quote ${quote.id}${quote.project ? ` for ${quote.project}` : ''}.`)}`;
  if (convert) return <ConvertModal quote={quote} hubs={hubs} onClose={() => setConvert(false)} onDone={onSaved} />;
  return (
    <Modal wide title={`Quote ${quote.id}`} onClose={onClose} footer={<>{!quote.order_id && <button className="mp-btn pine" onClick={() => setConvert(true)}>Convert to order</button>}<span className="mp-spacer" /><button className="mp-btn" onClick={onClose}>Close</button><button className="mp-btn primary" disabled={busy} onClick={save}>Save</button></>}>
      <div className="mp-grid k2" style={{ gap: 18 }}>
        <div>
          <b className="mp-strong" style={{ fontSize: 15 }}>{quote.name}</b>
          <div>{quote.company}</div>
          <div className="mp-small mp-muted">{quote.email || 'No email'} · {quote.city}</div>
          <div className="mp-row" style={{ margin: '10px 0' }}>
            <a className="mp-btn sm" href={`tel:+91${quote.phone}`}><Phone /> +91 {quote.phone}</a>
            <a className="mp-btn sm" href={wa} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
          </div>
          <div className="mp-label">Project</div>
          <div style={{ marginBottom: 10 }}>{quote.project || '—'}</div>
          <div className="mp-label">Materials asked for</div>
          <table className="mp-table"><tbody>{(quote.items || []).map((i: any, k: number) => <tr key={k}><td>{i.material}</td><td className="num">{i.quantity} {i.unit}</td></tr>)}</tbody></table>
          {quote.notes && (<><div className="mp-label" style={{ marginTop: 10 }}>Customer notes</div><div>{quote.notes}</div></>)}
          {quote.order_id && <div className="mp-banner info" style={{ margin: '12px 0 0' }}>Converted to order <Link href={`/admin/orders/${quote.order_id}`} className="mp-strong">{quote.order_id}</Link></div>}
        </div>
        <div>
          <label className="mp-label">Status</label>
          <select className="mp-select" value={status} onChange={(e) => setStatus(e.target.value)}>{QUOTE_STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABEL[s]}</option>)}</select>
          <label className="mp-label" style={{ marginTop: 12 }}>Quoted total (₹, incl. GST)</label>
          <input className="mp-input" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ''))} />
          <label className="mp-label" style={{ marginTop: 12 }}>Sales desk notes</label>
          <textarea className="mp-textarea" rows={7} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called on…, rates offered…, follow up on…" />
        </div>
      </div>
    </Modal>
  );
}

function ConvertModal({ quote, hubs, onClose, onDone }: { quote: any; hubs: { id: string; name: string }[]; onClose: () => void; onDone: () => void }) {
  const { toast } = usePanel();
  const [hub, setHub] = useState(hubs[0]?.id);
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState('cod');
  const [items, setItems] = useState<{ id: string; name: string; unit: string; price: number; qty: string }[]>([]);
  const [q, setQ] = useState('');
  const { data: found } = useData<{ products: any[] }>(q.length >= 2 ? `/api/panel/catalogue?q=${encodeURIComponent(q)}` : null);
  const [busy, setBusy] = useState(false);
  const total = items.reduce((s, i) => s + i.price * (Number(i.qty) || 0), 0);
  const submit = async () => {
    setBusy(true);
    try {
      const d = await api(`/api/panel/quotes/${encodeURIComponent(quote.id)}`, { body: { hub_id: hub, address, payment_method: payment, items: items.map((i) => ({ id: i.id, qty: Number(i.qty), price: i.price })) } });
      toast(`Order ${d.order.id} created`);
      onDone();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal wide title={`Convert ${quote.id} to an order`} onClose={onClose} footer={<><span className="mp-strong">Subtotal {rupee(total)}</span><span className="mp-spacer" /><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={busy || !items.length || address.length < 10} onClick={submit}>Create order</button></>}>
      <div className="mp-grid k3" style={{ gap: 12 }}>
        <div><label className="mp-label">Hub</label><select className="mp-select" value={hub} onChange={(e) => setHub(e.target.value)}>{hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>
        <div><label className="mp-label">Payment</label><select className="mp-select" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="cod">Cash on delivery</option><option value="upi">UPI on delivery</option></select></div>
        <div><label className="mp-label">Customer</label><div className="mp-strong" style={{ paddingTop: 8 }}>{quote.name} · {quote.phone}</div></div>
      </div>
      <label className="mp-label" style={{ marginTop: 12 }}>Site address *</label>
      <input className="mp-input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full site address with pincode" />
      <label className="mp-label" style={{ marginTop: 12 }}>Add products from the catalogue</label>
      <input className="mp-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. OPC 53, TMT 12mm" />
      {q.length >= 2 && (
        <div className="mp-card" style={{ maxHeight: 180, overflowY: 'auto', marginTop: 6 }}>
          {(found?.products || []).slice(0, 20).map((p) => (
            <div key={p.id} className="mp-row" style={{ padding: '7px 12px', borderBottom: '1px solid var(--line-2)' }}>
              <span style={{ flex: 1 }}>{p.name} <span className="mp-small mp-muted">· {p.unit} · {rupee(p.override?.price || p.sellingPrice)}</span></span>
              <button className="mp-btn sm" onClick={() => { if (!items.some((i) => i.id === p.id)) setItems([...items, { id: p.id, name: p.name, unit: p.unit, price: Number(p.override?.price || p.sellingPrice), qty: '1' }]); }}><Plus /> Add</button>
            </div>
          ))}
        </div>
      )}
      {items.length > 0 && (
        <table className="mp-table" style={{ marginTop: 10 }}>
          <thead><tr><th>Product</th><th>Qty</th><th>Rate (₹)</th><th className="num">Amount</th><th></th></tr></thead>
          <tbody>
            {items.map((i, k) => (
              <tr key={i.id}>
                <td>{i.name}<div className="mp-small mp-muted">{i.unit}</div></td>
                <td><input className="mp-input" style={{ width: 80 }} value={i.qty} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, qty: e.target.value.replace(/\D/g, '') } : x)))} /></td>
                <td><input className="mp-input" type="number" min="0" step="0.01" style={{ width: 100 }} value={i.price} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, price: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 } : x)))} /></td>
                <td className="num">{rupee(i.price * (Number(i.qty) || 0))}</td>
                <td><button className="mp-btn ghost sm" aria-label="Remove" onClick={() => setItems(items.filter((_, j) => j !== k))}><Trash2 /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

// ───────────────────────── Delivery ─────────────────────────

export function AdminDelivery() {
  const { hubName } = usePanel();
  const [days, setDays] = useState(7);
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?days=${days}&status=out_for_delivery,delivered,failed,returned`, 20000);
  const orders = (data?.orders || []).filter((o) => o.dispatch);
  const trips = useMemo(() => {
    const m = new Map<string, Order[]>();
    for (const o of orders) {
      const k = o.dispatch?.trip_id || o.id;
      m.set(k, [...(m.get(k) || []), o]);
    }
    return Array.from(m.entries()).map(([id, list]) => ({ id, list, d: list[0].dispatch!, at: list.map((o) => o.dispatched_at || '').sort()[0] })).sort((a, b) => b.at.localeCompare(a.at));
  }, [orders]);
  const onRoad = orders.filter((o) => o.status === 'out_for_delivery');
  const delivered = orders.filter((o) => o.status === 'delivered');
  const ontime = delivered.filter((o) => (o.delivered_at || '') <= o.promise_at).length;
  const avgTrip = delivered.length ? Math.round(delivered.reduce((s, o) => s + (new Date(o.delivered_at!).getTime() - new Date(o.dispatched_at || o.created_at).getTime()) / 60000, 0) / delivered.length) : null;

  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="On the road now" value={onRoad.length} />
        <Kpi label="Trips" value={trips.length} delta={`Last ${days} days`} />
        <Kpi label="On-time delivery" value={delivered.length ? `${Math.round((ontime / delivered.length) * 100)}%` : '—'} delta={`${ontime} of ${delivered.length}`} />
        <Kpi label="Avg. dispatch → delivered" value={avgTrip === null ? '—' : `${avgTrip} min`} />
      </div>
      <div className="mp-grid side">
        <div className="mp-card mp-table-wrap">
          <div className="mp-card-h"><h2>Trips</h2><div className="right"><select className="mp-select" style={{ width: 130 }} value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={1}>Today</option><option value={7}>7 days</option><option value={30}>30 days</option></select></div></div>
          <table className="mp-table">
            <thead><tr><th>Left hub</th><th>Fleet</th><th>Vehicle</th><th>Driver</th><th>Orders</th><th>Hub</th><th>Status</th></tr></thead>
            <tbody>
              {trips.map((t) => (
                <tr key={t.id}>
                  <td className="mp-small">{fmtTime(t.at)}</td>
                  <td>{fleetLabel(t.d.fleet)}<div className="mp-small mp-muted">{t.d.source || ''}</div></td>
                  <td className="mp-mono">{t.d.vehicle_no || '—'}</td>
                  <td>{t.d.driver_name || '—'}{t.d.driver_phone && <div className="mp-small"><a href={`tel:+91${t.d.driver_phone}`}>+91 {t.d.driver_phone}</a></div>}</td>
                  <td>{t.list.map((o) => <div key={o.id}><Link className="mp-strong" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.id}</Link></div>)}</td>
                  <td>{hubName(t.list[0].hub_id)}</td>
                  <td>{t.list.map((o) => <div key={o.id}><StatusPill status={o.status} /></div>)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!trips.length && <Empty title="No trips in this period" />}
        </div>
        <div className="mp-card">
          <div className="mp-card-h"><h2>Fleet used</h2></div>
          <div className="mp-card-b">
            {FLEET_TYPES.map((f) => {
              const n = trips.filter((t) => t.d.fleet === f.id).length;
              return <div key={f.id} className="mp-hbar"><span className="n">{f.label}</span><span className="t"><i style={{ width: `${trips.length ? (n / trips.length) * 100 : 0}%` }} /></span><span className="v">{n}</span></div>;
            })}
            <p className="mp-small mp-muted">Matelio hires vehicles per trip. Track which fleet type each order needed, to plan contracts with transporters.</p>
          </div>
        </div>
      </div>
    </>
  );
}

// ───────────────────────── Customers ─────────────────────────

export function AdminCustomers() {
  const { hubName } = usePanel();
  const { data } = useData<{ orders: Order[] }>('/api/panel/orders?days=400&limit=5000');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const customers = useMemo(() => {
    const m = new Map<string, { phone: string; name: string; email: string; business: string; gstin: string; orders: Order[]; spend: number; first: string; last: string; hubs: Set<string> }>();
    for (const o of data?.orders || []) {
      const c = m.get(o.phone) || { phone: o.phone, name: o.customer_name, email: '', business: '', gstin: '', orders: [], spend: 0, first: o.created_at, last: o.created_at, hubs: new Set<string>() };
      c.orders.push(o);
      c.spend += revenueOf(o);
      c.email ||= o.email || '';
      c.business ||= o.business_name || '';
      c.gstin ||= o.gstin || '';
      if (o.created_at < c.first) c.first = o.created_at;
      if (o.created_at > c.last) { c.last = o.created_at; c.name = o.customer_name; }
      c.hubs.add(o.hub_id);
      m.set(o.phone, c);
    }
    return Array.from(m.values()).sort((a, b) => b.spend - a.spend);
  }, [data]);
  const rows = customers.filter((c) => !q || `${c.name} ${c.phone} ${c.business} ${c.gstin} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const current = customers.find((c) => c.phone === open);
  const repeat = customers.filter((c) => c.orders.length > 1).length;

  return (
    <>
      <div className="mp-grid k4" style={{ marginBottom: 16 }}>
        <Kpi accent label="Customers" value={customers.length} />
        <Kpi label="Ordered more than once" value={repeat} delta={customers.length ? `${Math.round((repeat / customers.length) * 100)}% repeat` : ''} />
        <Kpi label="With GSTIN (business)" value={customers.filter((c) => c.gstin).length} />
        <Kpi label="Lifetime revenue" value={rupee(customers.reduce((s, c) => s + c.spend, 0))} />
      </div>
      <div className="mp-row" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#a1a1aa' }} />
          <input className="mp-input" style={{ paddingLeft: 32 }} placeholder="Name, phone, business, GSTIN" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="mp-spacer" />
        <button className="mp-btn" disabled={!rows.length} onClick={() => downloadCsv('matelio-customers.csv', rows.map((c) => ({ Name: c.name, Phone: c.phone, Email: c.email, Business: c.business, GSTIN: c.gstin, Orders: c.orders.length, 'Total spend': c.spend, 'First order': fmtTime(c.first), 'Last order': fmtTime(c.last) })))}><Download /> Excel (CSV)</button>
      </div>
      <div className="mp-card mp-table-wrap">
        <table className="mp-table">
          <thead><tr><th>Customer</th><th>Business / GSTIN</th><th className="num">Orders</th><th className="num">Spend</th><th>Last order</th><th>Hubs</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.phone} className="click" onClick={() => setOpen(c.phone)}>
                <td><b className="mp-strong">{c.name}</b><div className="mp-small mp-muted">+91 {c.phone}{c.email ? ` · ${c.email}` : ''}</div></td>
                <td>{c.business || '—'}{c.gstin && <div className="mp-mono">{c.gstin}</div>}</td>
                <td className="num">{c.orders.length}</td>
                <td className="num mp-strong">{rupee(c.spend)}</td>
                <td className="mp-small">{fmtTime(c.last)}</td>
                <td className="mp-small">{Array.from(c.hubs).map(hubName).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title={data ? 'No customers yet' : 'Loading…'}>{data ? 'Customers appear here after their first order.' : null}</Empty>}
      </div>
      {current && (
        <Modal wide title={current.name} onClose={() => setOpen(null)}>
          <div className="mp-row" style={{ marginBottom: 12 }}>
            <a className="mp-btn sm" href={`tel:+91${current.phone}`}><Phone /> +91 {current.phone}</a>
            <a className="mp-btn sm" href={`https://wa.me/91${current.phone}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
            <span className="mp-muted mp-small">{current.business} {current.gstin}</span>
          </div>
          <table className="mp-table">
            <thead><tr><th>Order</th><th>Placed</th><th>Hub</th><th className="num">Total</th><th>Status</th></tr></thead>
            <tbody>{current.orders.map((o) => <tr key={o.id}><td><Link className="mp-strong" href={`/admin/orders/${encodeURIComponent(o.id)}`}>{o.id}</Link></td><td className="mp-small">{fmtTime(o.created_at)}</td><td>{hubName(o.hub_id)}</td><td className="num">{rupee(o.total)}</td><td><StatusPill status={o.status} /></td></tr>)}</tbody>
          </table>
        </Modal>
      )}
    </>
  );
}
