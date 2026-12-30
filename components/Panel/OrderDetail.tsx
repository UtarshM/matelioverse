'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Phone, MessageCircle, MapPin, Printer, Check, ArrowLeft, Truck, PackageCheck, XCircle, RotateCcw } from 'lucide-react';
import { api, Countdown, Modal, StatusPill, useData } from './ui';
import { usePanel } from './PanelShell';
import {
  FLEET_SOURCES, FLEET_TYPES, PAYMENT_LABEL, fleetLabel, fmtTime, rackCompare, rupee, STATUS_LABEL,
  type Order, type OrderEvent,
} from '@/lib/panel/constants';

type Item = Order['items'][number] & { stock?: number | null };

export default function OrderDetail({ id, kind }: { id: string; kind: 'admin' | 'hub' }) {
  const { toast, hubName, hubs, session } = usePanel();
  const { data, reload, error } = useData<{ order: Order; events: OrderEvent[] }>(`/api/panel/orders/${encodeURIComponent(id)}`, 20000);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<null | 'reject' | 'cancel' | 'fail' | 'reassign' | 'paid' | 'note'>(null);

  if (error) return <div className="mp-card mp-card-b">{error}</div>;
  if (!data) return <div className="mp-muted">Loading order…</div>;
  const { order, events } = data;

  const act = async (action: string, body: Record<string, unknown> = {}, ok?: string) => {
    setBusy(true);
    try {
      await api(`/api/panel/orders/${encodeURIComponent(order.id)}`, { body: { action, ...body } });
      toast(ok || 'Saved');
      setModal(null);
      reload();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const back = kind === 'admin' ? '/admin/orders' : '/hub';
  const open = !['delivered', 'cancelled', 'returned'].includes(order.status);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.address)}`;
  const wa = `https://wa.me/91${order.phone}?text=${encodeURIComponent(`Hello ${order.customer_name}, this is Matelio about your order ${order.id}.`)}`;

  return (
    <>
      <div className="mp-row" style={{ marginBottom: 14 }}>
        <Link href={back} className="mp-btn sm"><ArrowLeft /> Back</Link>
        <b className="mp-strong" style={{ fontSize: 18 }}>{order.id}</b>
        <StatusPill status={order.status} />
        <span className="mp-pill plain p">{order.delivery_type === 'instant' ? 'Fast delivery' : 'Scheduled'}</span>
        {open && order.status !== 'failed' && <Countdown to={order.promise_at} />}
        <span className="mp-spacer" />
        <button className="mp-btn sm" onClick={() => window.print()}><Printer /> Print slip</button>
      </div>

      <div className="mp-grid side">
        <div className="mp-grid">
          {kind === 'hub' || session.role === 'hub' ? (
            <HubWork order={order} busy={busy} act={act} openModal={setModal} />
          ) : (
            <AdminWork order={order} busy={busy} openModal={setModal} act={act} />
          )}

          <div className="mp-card">
            <div className="mp-card-h"><h2>Items</h2><span className="mp-sub">{order.items.length} lines</span></div>
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead><tr><th>Product</th><th>Rack</th><th className="num">Qty</th><th className="num">Picked</th><th className="num">Price</th><th className="num">Total</th></tr></thead>
                <tbody>
                  {[...order.items].sort((a, b) => rackCompare(a.rack, b.rack)).map((i) => (
                    <tr key={i.id}>
                      <td><b className="mp-strong">{i.name}</b><div className="mp-small mp-muted">{i.brand} · {i.unit}</div></td>
                      <td className="mp-mono">{i.rack || '—'}</td>
                      <td className="num">{i.qty}</td>
                      <td className="num">{i.picked ?? '—'}</td>
                      <td className="num">{rupee(i.price)}</td>
                      <td className="num">{rupee(i.price * (i.picked ?? i.qty))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mp-card-b" style={{ maxWidth: 340, marginLeft: 'auto' }}>
              <div className="mp-stat-line"><span>Subtotal</span><b>{rupee(order.subtotal)}</b></div>
              <div className="mp-stat-line"><span>Delivery fee</span><b>{rupee(order.delivery_fee)}</b></div>
              <div className="mp-stat-line"><span>Handling fee</span><b>{rupee(order.handling_fee)}</b></div>
              <div className="mp-stat-line" style={{ fontSize: 15 }}><span>Total (incl. GST)</span><b>{rupee(order.total)}</b></div>
            </div>
          </div>
        </div>

        <div className="mp-grid">
          <div className="mp-card">
            <div className="mp-card-h"><h2>Customer</h2></div>
            <div className="mp-card-b">
              <b className="mp-strong" style={{ fontSize: 15 }}>{order.customer_name}</b>
              {order.business_name && <div>{order.business_name}</div>}
              {order.gstin && <div className="mp-mono">GSTIN {order.gstin}</div>}
              <div className="mp-muted mp-small">{order.email || 'No email'}</div>
              <div className="mp-row" style={{ marginTop: 10 }}>
                <a className="mp-btn sm" href={`tel:+91${order.phone}`}><Phone /> +91 {order.phone}</a>
                <a className="mp-btn sm" href={wa} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a>
              </div>
              <div style={{ marginTop: 14 }} className="mp-label">Site address</div>
              <div>{order.address}</div>
              <a className="mp-btn sm" style={{ marginTop: 8 }} href={mapUrl} target="_blank" rel="noreferrer"><MapPin /> Open in Maps</a>
              {order.notes && (<><div style={{ marginTop: 14 }} className="mp-label">Notes</div><div>{order.notes}</div></>)}
            </div>
          </div>

          <div className="mp-card">
            <div className="mp-card-h"><h2>Delivery & payment</h2></div>
            <div className="mp-card-b">
              <dl className="mp-dl">
                <dt>Hub</dt><dd>{hubName(order.hub_id)}</dd>
                <dt>Placed</dt><dd>{fmtTime(order.created_at)}</dd>
                <dt>Promised by</dt><dd>{fmtTime(order.promise_at)}</dd>
                <dt>Payment</dt><dd>{PAYMENT_LABEL[order.payment_method]} · <span className={`mp-pill plain ${order.payment_status === 'paid' ? 'g' : 'a'}`}>{order.payment_status === 'paid' ? `Paid ${rupee(order.paid_amount)}` : 'Not paid'}</span></dd>
                {order.payment_ref && (<><dt>Payment ref</dt><dd className="mp-mono">{order.payment_ref}</dd></>)}
                {order.dispatch && (
                  <>
                    <dt>Fleet</dt><dd>{fleetLabel(order.dispatch.fleet)}{order.dispatch.source ? ` · ${order.dispatch.source}` : ''}</dd>
                    {order.dispatch.vehicle_no && (<><dt>Vehicle</dt><dd className="mp-mono">{order.dispatch.vehicle_no}</dd></>)}
                    {order.dispatch.driver_name && (<><dt>Driver</dt><dd>{order.dispatch.driver_name} · <a href={`tel:+91${order.dispatch.driver_phone}`}>+91 {order.dispatch.driver_phone}</a></dd></>)}
                  </>
                )}
                {order.reason && (<><dt>Reason</dt><dd>{order.reason}</dd></>)}
              </dl>
            </div>
          </div>

          <div className="mp-card">
            <div className="mp-card-h"><h2>Timeline</h2><div className="right"><button className="mp-btn sm" onClick={() => setModal('note')}>Add note</button></div></div>
            <div className="mp-card-b">
              <ul className="mp-tl">
                {events.map((e) => (
                  <li key={e.id}>
                    <div className="w">{e.from_status === e.to_status ? 'Note' : STATUS_LABEL[e.to_status as keyof typeof STATUS_LABEL] || e.to_status}</div>
                    {e.note && <div className="mp-small">{e.note}</div>}
                    <div className="t">{fmtTime(e.at)} · {e.actor}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <PrintSlip order={order} hub={hubs.find((h) => h.id === order.hub_id)} />

      {modal === 'reject' && <ReasonModal title="Reject order" label="Why can't this hub supply it?" hint="Head office will move it to another hub or cancel it." button="Reject order" danger busy={busy} onClose={() => setModal(null)} onSubmit={(reason) => act('reject', { reason }, 'Order rejected, head office informed')} />}
      {modal === 'cancel' && <ReasonModal title="Cancel order" label="Reason for cancelling" hint={order.stock_deducted ? 'Picked goods will be added back to stock.' : undefined} button="Cancel order" danger busy={busy} onClose={() => setModal(null)} onSubmit={(reason) => act('cancel', { reason }, 'Order cancelled')} />}
      {modal === 'fail' && <ReasonModal title="Delivery failed" label="What happened?" hint="e.g. Site closed, customer refused, wrong address" button="Mark failed" danger busy={busy} onClose={() => setModal(null)} onSubmit={(reason) => act('fail', { reason }, 'Marked as failed')} />}
      {modal === 'note' && <ReasonModal title="Add a note" label="Note" button="Save note" busy={busy} onClose={() => setModal(null)} onSubmit={(note) => act('note', { note }, 'Note added')} />}
      {modal === 'reassign' && <ReassignModal order={order} busy={busy} onClose={() => setModal(null)} onSubmit={(hub_id, note) => act('reassign', { hub_id, note }, 'Order moved')} />}
      {modal === 'paid' && <PaidModal order={order} busy={busy} onClose={() => setModal(null)} onSubmit={(paid_amount, payment_ref) => act('mark_paid', { paid_amount, payment_ref }, 'Payment recorded')} />}
    </>
  );
}

// ───────────────────────── Hub workflow ─────────────────────────

function HubWork({ order, busy, act, openModal }: { order: Order; busy: boolean; act: (a: string, b?: any, ok?: string) => Promise<void>; openModal: (m: any) => void }) {
  switch (order.status) {
    case 'new':
      return (
        <div className="mp-card mp-card-b" style={{ borderColor: 'var(--o)', background: 'var(--o-tint)' }}>
          <b className="mp-strong" style={{ fontSize: 16 }}>New order — accept it if this hub can supply everything.</b>
          <p className="mp-muted" style={{ margin: '4px 0 14px' }}>The countdown has started. Accepting tells the customer you are on it.</p>
          <div className="mp-row">
            <button className="mp-btn primary big" disabled={busy} onClick={() => act('accept', {}, 'Order accepted')}><Check /> Accept order</button>
            <button className="mp-btn danger big" disabled={busy} onClick={() => openModal('reject')}><XCircle /> Can't supply</button>
          </div>
        </div>
      );
    case 'accepted':
      return (
        <div className="mp-card mp-card-b">
          <b className="mp-strong" style={{ fontSize: 16 }}>Accepted. Start picking when a picker is free.</b>
          <div className="mp-row" style={{ marginTop: 12 }}>
            <button className="mp-btn primary big" disabled={busy} onClick={() => act('start_pick', {}, 'Picking started')}>Start picking</button>
            <button className="mp-btn danger" disabled={busy} onClick={() => openModal('reject')}>Can't supply</button>
          </div>
        </div>
      );
    case 'picking':
      return <PickList order={order} busy={busy} act={act} />;
    case 'packed':
      return <DispatchForm order={order} busy={busy} act={act} />;
    case 'out_for_delivery':
      return <DeliverForm order={order} busy={busy} act={act} onFail={() => openModal('fail')} />;
    case 'failed':
      return (
        <div className="mp-card mp-card-b" style={{ borderColor: '#f3c6c6' }}>
          <b className="mp-strong" style={{ fontSize: 16 }}>Delivery failed: {order.reason}</b>
          <p className="mp-muted" style={{ margin: '4px 0 12px' }}>Try again, or bring the goods back and add them to stock.</p>
          <div className="mp-row">
            <button className="mp-btn primary" disabled={busy} onClick={() => act('retry', {}, 'Out for delivery again')}><Truck /> Try delivery again</button>
            <button className="mp-btn" disabled={busy} onClick={() => act('return', {}, 'Goods back in stock')}><RotateCcw /> Goods back at hub</button>
          </div>
        </div>
      );
    case 'rejected':
      return <div className="mp-card mp-card-b"><b className="mp-strong">Rejected: {order.reason}</b><div className="mp-muted">Waiting for head office to move or cancel it.</div></div>;
    default:
      return <div className="mp-card mp-card-b"><b className="mp-strong">This order is {STATUS_LABEL[order.status].toLowerCase()}.</b></div>;
  }
}

function PickList({ order, busy, act }: { order: Order; busy: boolean; act: (a: string, b?: any, ok?: string) => Promise<void> }) {
  const items = useMemo(() => [...(order.items as Item[])].sort((a, b) => rackCompare(a.rack, b.rack)), [order.items]);
  const [picked, setPicked] = useState<Record<string, number>>(() => Object.fromEntries(order.items.map((i) => [i.id, i.picked ?? 0])));
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setPicked(Object.fromEntries(order.items.map((i) => [i.id, i.picked ?? 0]))), [order.id]); // eslint-disable-line
  const set = (id: string, v: number, max: number) => setPicked((p) => ({ ...p, [id]: Math.max(0, Math.min(max, Math.round(v) || 0)) }));
  const doneCount = items.filter((i) => picked[i.id] >= i.qty).length;
  const short = items.filter((i) => picked[i.id] < i.qty);

  return (
    <div className="mp-card">
      <div className="mp-card-h">
        <h2>Pick list</h2>
        <span className="mp-sub">Sorted by rack, walk once · {doneCount}/{items.length} done</span>
        <div className="right">
          <button className="mp-btn sm" disabled={busy} onClick={() => act('save_pick', { picked }, 'Progress saved')}>Save progress</button>
        </div>
      </div>
      {items.map((i) => {
        const done = picked[i.id] >= i.qty;
        return (
          <div key={i.id} className={`mp-pick ${done ? 'done' : ''}`}>
            <div className={`rack ${i.rack ? '' : 'none'}`}>{i.rack || 'No rack'}</div>
            {i.image ? <img src={i.image} alt="" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} /> : null}
            <div className="nm">
              <b>{i.name}</b>
              <span className="mp-small mp-muted">Need {i.qty} {i.unit}{typeof i.stock === 'number' ? ` · ${i.stock} in stock` : ''}</span>
            </div>
            <div className="mp-qty">
              <button type="button" onClick={() => set(i.id, picked[i.id] - 1, i.qty)} aria-label="One less">−</button>
              <input value={picked[i.id]} inputMode="numeric" onChange={(e) => set(i.id, Number(e.target.value), i.qty)} aria-label={`Picked ${i.name}`} />
              <button type="button" onClick={() => set(i.id, picked[i.id] + 1, i.qty)} aria-label="One more">+</button>
            </div>
            <button type="button" className={`mp-check ${done ? 'on' : ''}`} onClick={() => set(i.id, done ? 0 : i.qty, i.qty)} aria-label={done ? 'Unmark' : 'All picked'}><Check size={18} /></button>
          </div>
        );
      })}
      <div className="mp-card-b mp-row">
        <span className="mp-muted mp-small">Packed goods are taken out of stock automatically.</span>
        <span className="mp-spacer" />
        <button className="mp-btn primary big" disabled={busy} onClick={() => (short.length ? setConfirm(true) : act('pack', { picked }, 'Packed — ready to dispatch'))}><PackageCheck /> Mark packed</button>
      </div>
      {confirm && (
        <Modal title="Some items are short" onClose={() => setConfirm(false)} footer={<><button className="mp-btn" onClick={() => setConfirm(false)}>Keep picking</button><button className="mp-btn primary" disabled={busy} onClick={() => act('pack', { picked }, 'Packed with short items')}>Send part-filled</button></>}>
          <p style={{ marginTop: 0 }}>These items are not fully picked. The order total will be reduced and head office can see it.</p>
          <ul>{short.map((i) => <li key={i.id}><b>{i.name}</b>: {picked[i.id]} of {i.qty} {i.unit}</li>)}</ul>
        </Modal>
      )}
    </div>
  );
}

function DispatchForm({ order, busy, act }: { order: Order; busy: boolean; act: (a: string, b?: any, ok?: string) => Promise<void> }) {
  const [f, setF] = useState({ fleet: '', source: FLEET_SOURCES[0] as string, driver_name: '', driver_phone: '', vehicle_no: '' });
  const [also, setAlso] = useState<string[]>([]);
  const { data } = useData<{ orders: Order[] }>(`/api/panel/orders?status=packed&hub=${order.hub_id}&days=3`);
  const others = (data?.orders || []).filter((o) => o.id !== order.id);
  const pickup = f.fleet === 'customer_pickup';
  return (
    <div className="mp-card">
      <div className="mp-card-h"><h2>Dispatch</h2><span className="mp-sub">Packed. Choose the vehicle and driver.</span></div>
      <div className="mp-card-b">
        <div className="mp-label">Fleet type</div>
        <div className="mp-grid k3" style={{ gap: 8, marginBottom: 14 }}>
          {FLEET_TYPES.map((t) => (
            <button key={t.id} type="button" onClick={() => setF({ ...f, fleet: t.id })} className="mp-btn" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '10px 12px', whiteSpace: 'normal', textAlign: 'left', ...(f.fleet === t.id ? { borderColor: 'var(--o)', background: 'var(--o-tint)', boxShadow: '0 0 0 2px rgba(249,121,56,.25)' } : {}) }}>
              <span>{t.label}</span>
              <span className="mp-small mp-muted" style={{ fontWeight: 500 }}>{t.hint}</span>
            </button>
          ))}
        </div>
        {!pickup && (
          <div className="mp-grid k2" style={{ gap: 12 }}>
            <div><label className="mp-label">Vehicle from</label><select className="mp-select" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>{FLEET_SOURCES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="mp-label">Vehicle number</label><input className="mp-input" placeholder="GJ01AB1234" value={f.vehicle_no} onChange={(e) => setF({ ...f, vehicle_no: e.target.value.toUpperCase() })} /></div>
            <div><label className="mp-label">Driver name</label><input className="mp-input" value={f.driver_name} onChange={(e) => setF({ ...f, driver_name: e.target.value })} /></div>
            <div><label className="mp-label">Driver mobile</label><input className="mp-input" inputMode="numeric" maxLength={10} value={f.driver_phone} onChange={(e) => setF({ ...f, driver_phone: e.target.value.replace(/\D/g, '') })} /></div>
          </div>
        )}
        {others.length > 0 && !pickup && (
          <div style={{ marginTop: 14 }}>
            <div className="mp-label">Send other packed orders on the same vehicle</div>
            {others.map((o) => (
              <label key={o.id} className="mp-row" style={{ padding: '6px 0' }}>
                <input type="checkbox" checked={also.includes(o.id)} onChange={(e) => setAlso(e.target.checked ? [...also, o.id] : also.filter((x) => x !== o.id))} />
                <b className="mp-strong">{o.id}</b><span className="mp-muted mp-small">{o.customer_name} · {o.address.slice(0, 50)}</span>
              </label>
            ))}
          </div>
        )}
        <div className="mp-row end" style={{ marginTop: 16 }}>
          <button className="mp-btn primary big" disabled={busy || !f.fleet} onClick={() => act('dispatch', { ...f, also }, pickup ? 'Ready for collection' : 'Out for delivery')}><Truck /> {pickup ? 'Ready for customer' : 'Send out for delivery'}</button>
        </div>
      </div>
    </div>
  );
}

function DeliverForm({ order, busy, act, onFail }: { order: Order; busy: boolean; act: (a: string, b?: any, ok?: string) => Promise<void>; onFail: () => void }) {
  const [amount, setAmount] = useState(String(order.payment_status === 'paid' ? 0 : order.total));
  const [ref, setRef] = useState('');
  return (
    <div className="mp-card">
      <div className="mp-card-h"><h2>Delivery</h2><span className="mp-sub">{fleetLabel(order.dispatch?.fleet)} {order.dispatch?.vehicle_no || ''} · {order.dispatch?.driver_name || ''}</span></div>
      <div className="mp-card-b">
        <div className="mp-grid k2" style={{ gap: 12 }}>
          <div><label className="mp-label">Amount collected ({PAYMENT_LABEL[order.payment_method]})</label><input className="mp-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <div><label className="mp-label">{order.payment_method === 'upi' ? 'UPI reference (UTR)' : 'Receipt / note (optional)'}</label><input className="mp-input" value={ref} onChange={(e) => setRef(e.target.value)} /></div>
        </div>
        <div className="mp-row" style={{ marginTop: 16 }}>
          <button className="mp-btn danger" disabled={busy} onClick={onFail}><XCircle /> Delivery failed</button>
          <span className="mp-spacer" />
          <button className="mp-btn primary big" disabled={busy} onClick={() => act('deliver', { paid_amount: Number(amount) || 0, payment_ref: ref }, 'Delivered')}><Check /> Mark delivered</button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Admin actions ─────────────────────────

function AdminWork({ order, busy, openModal, act }: { order: Order; busy: boolean; openModal: (m: any) => void; act: (a: string, b?: any, ok?: string) => Promise<void> }) {
  const canCancel = ['new', 'accepted', 'picking', 'packed', 'rejected', 'failed'].includes(order.status);
  const canMove = ['new', 'accepted', 'rejected'].includes(order.status);
  return (
    <div className="mp-card mp-card-b" style={order.status === 'rejected' ? { borderColor: '#f3c6c6', background: 'var(--bad-bg)' } : undefined}>
      {order.status === 'rejected' && <b className="mp-strong" style={{ display: 'block', marginBottom: 8 }}>The hub rejected this order: {order.reason}. Move it to another hub or cancel it.</b>}
      <div className="mp-row">
        {canMove && <button className="mp-btn pine" disabled={busy} onClick={() => openModal('reassign')}>Move to another hub</button>}
        {order.payment_status !== 'paid' && order.status !== 'cancelled' && <button className="mp-btn" disabled={busy} onClick={() => openModal('paid')}>Mark payment received</button>}
        {order.status === 'failed' && <button className="mp-btn" disabled={busy} onClick={() => act('retry', {}, 'Out for delivery again')}>Retry delivery</button>}
        <Link className="mp-btn" href={`/hub/orders/${encodeURIComponent(order.id)}`}>Open in Hub panel</Link>
        <span className="mp-spacer" />
        {canCancel && <button className="mp-btn danger" disabled={busy} onClick={() => openModal('cancel')}>Cancel order</button>}
      </div>
    </div>
  );
}

function ReasonModal({ title, label, hint, button, danger, busy, onClose, onSubmit }: { title: string; label: string; hint?: string; button: string; danger?: boolean; busy: boolean; onClose: () => void; onSubmit: (v: string) => void }) {
  const [v, setV] = useState('');
  return (
    <Modal title={title} onClose={onClose} footer={<><button className="mp-btn" onClick={onClose}>Back</button><button className={`mp-btn ${danger ? 'danger' : 'primary'}`} disabled={busy || v.trim().length < 3} onClick={() => onSubmit(v.trim())}>{button}</button></>}>
      <label className="mp-label">{label}</label>
      <textarea className="mp-textarea" rows={3} value={v} onChange={(e) => setV(e.target.value)} autoFocus />
      {hint && <div className="mp-small mp-muted" style={{ marginTop: 6 }}>{hint}</div>}
    </Modal>
  );
}

function ReassignModal({ order, busy, onClose, onSubmit }: { order: Order; busy: boolean; onClose: () => void; onSubmit: (hub: string, note: string) => void }) {
  const { hubs } = usePanel();
  const [hub, setHub] = useState(hubs.find((h) => h.id !== order.hub_id)?.id || '');
  const [note, setNote] = useState('');
  return (
    <Modal title="Move order to another hub" onClose={onClose} footer={<><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={busy || !hub} onClick={() => onSubmit(hub, note)}>Move order</button></>}>
      <label className="mp-label">New hub</label>
      <select className="mp-select" value={hub} onChange={(e) => setHub(e.target.value)}>
        {hubs.map((h) => <option key={h.id} value={h.id} disabled={h.id === order.hub_id && order.status !== 'rejected'}>{h.name}{h.settings.open ? '' : ' (closed)'}</option>)}
      </select>
      <label className="mp-label" style={{ marginTop: 12 }}>Note (optional)</label>
      <input className="mp-input" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mp-small mp-muted" style={{ marginTop: 8 }}>It goes back to "New" in that hub's queue.</div>
    </Modal>
  );
}

function PaidModal({ order, busy, onClose, onSubmit }: { order: Order; busy: boolean; onClose: () => void; onSubmit: (amount: number, ref: string) => void }) {
  const [a, setA] = useState(String(order.total));
  const [r, setR] = useState('');
  return (
    <Modal title="Record payment" onClose={onClose} footer={<><button className="mp-btn" onClick={onClose}>Back</button><button className="mp-btn primary" disabled={busy || !(Number(a) > 0)} onClick={() => onSubmit(Number(a), r)}>Save</button></>}>
      <label className="mp-label">Amount received</label>
      <input className="mp-input" value={a} inputMode="numeric" onChange={(e) => setA(e.target.value.replace(/[^\d.]/g, ''))} />
      <label className="mp-label" style={{ marginTop: 12 }}>Reference (UTR, receipt no.)</label>
      <input className="mp-input" value={r} onChange={(e) => setR(e.target.value)} />
    </Modal>
  );
}

function PrintSlip({ order, hub }: { order: Order; hub?: { name: string; address: string; phone: string } }) {
  return (
    <div className="mp-print">
      <img src="/logo.svg" alt="Matelioverse" style={{ height: 26 }} />
      <h2 style={{ margin: '14px 0 2px' }}>Delivery slip · {order.id}</h2>
      <div>{fmtTime(order.created_at)} · {hub?.name} hub · {hub?.phone}</div>
      <hr />
      <b>{order.customer_name}</b> · +91 {order.phone}{order.business_name ? ` · ${order.business_name}` : ''}{order.gstin ? ` · GSTIN ${order.gstin}` : ''}
      <div>{order.address}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12 }}>
        <thead><tr><th style={{ textAlign: 'left' }}>Item</th><th>Rack</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
        <tbody>{[...order.items].sort((a, b) => rackCompare(a.rack, b.rack)).map((i) => <tr key={i.id}><td>{i.name}<br /><small>{i.unit}</small></td><td style={{ textAlign: 'center' }}>{i.rack || ''}</td><td style={{ textAlign: 'center' }}>{i.picked ?? i.qty}</td><td style={{ textAlign: 'right' }}>{rupee(i.price * (i.picked ?? i.qty))}</td></tr>)}</tbody>
      </table>
      <p style={{ textAlign: 'right' }}>Delivery {rupee(order.delivery_fee)} · Handling {rupee(order.handling_fee)}<br /><b>Total {rupee(order.total)} (incl. GST) · {PAYMENT_LABEL[order.payment_method]}</b></p>
      {order.dispatch && <p>{fleetLabel(order.dispatch.fleet)} {order.dispatch.vehicle_no || ''} · {order.dispatch.driver_name || ''} {order.dispatch.driver_phone || ''}</p>}
      <p style={{ marginTop: 40 }}>Received in good condition: ____________________ (name, sign)</p>
    </div>
  );
}
