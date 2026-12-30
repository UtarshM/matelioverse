'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, ShoppingBag, Users, Package, Boxes, Store, FileText, Truck, Wallet, LifeBuoy, BarChart3,
  ShieldCheck, ListChecks, PackagePlus, ClipboardList, Settings, AlertTriangle, Info,
} from 'lucide-react';
import { api } from './ui';
import type { Session } from '@/lib/panel/auth';
import './panel.css';

export interface PanelHub {
  id: string;
  name: string;
  fastMinutes: number;
  phone: string;
  address: string;
  settings: { open: boolean; fast_paused: boolean; min_order: number; delivery_fee: number; free_above: number; handling_fee: number; hours: string; manager_name?: string; manager_phone?: string };
}

interface Ctx {
  session: Session;
  hubs: PanelHub[];
  setup: { database: 'supabase' | 'file' | 'none'; email: boolean; sheets: boolean };
  hubName: (id?: string | null) => string;
  toast: (msg: string, err?: boolean) => void;
  reloadMe: () => void;
}

const PanelCtx = createContext<Ctx | null>(null);
export const usePanel = () => useContext(PanelCtx)!;

type Kind = 'admin' | 'hub';

const NAV: Record<Kind, { group?: string; href: string; label: string; icon: any; key: string }[]> = {
  admin: [
    { group: 'Live', href: '/admin', label: 'Dashboard', icon: LayoutDashboard, key: 'dashboard' },
    { href: '/admin/orders', label: 'Orders', icon: ShoppingBag, key: 'orders' },
    { href: '/admin/quotes', label: 'Quotes (BOQ)', icon: FileText, key: 'quotes' },
    { href: '/admin/delivery', label: 'Delivery', icon: Truck, key: 'delivery' },
    { group: 'Business', href: '/admin/customers', label: 'Customers', icon: Users, key: 'customers' },
    { href: '/admin/catalogue', label: 'Catalogue', icon: Package, key: 'catalogue' },
    { href: '/admin/stock', label: 'Stock', icon: Boxes, key: 'stock' },
    { href: '/admin/hubs', label: 'Hubs', icon: Store, key: 'hubs' },
    { href: '/admin/payments', label: 'Payments', icon: Wallet, key: 'payments' },
    { href: '/admin/reports', label: 'Reports', icon: BarChart3, key: 'reports' },
    { group: 'Control', href: '/admin/requests', label: 'Support & requests', icon: LifeBuoy, key: 'requests' },
    { href: '/admin/staff', label: 'Staff & audit', icon: ShieldCheck, key: 'staff' },
  ],
  hub: [
    { group: 'Floor', href: '/hub', label: 'Order queue', icon: ListChecks, key: 'queue' },
    { href: '/hub/stock', label: 'Stock', icon: Boxes, key: 'stock' },
    { href: '/hub/inward', label: 'Goods received', icon: PackagePlus, key: 'inward' },
    { href: '/hub/summary', label: 'Shift summary', icon: ClipboardList, key: 'summary' },
    { href: '/hub/settings', label: 'Hub settings', icon: Settings, key: 'settings' },
  ],
};

export default function PanelShell({ kind, active, title, sub, actions, children }: { kind: Kind; active: string; title: string; sub?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const [me, setMe] = useState<Omit<Ctx, 'toast' | 'reloadMe' | 'hubName'> | null>(null);
  const [state, setState] = useState<'loading' | 'login' | 'ready' | 'wrong'>('loading');
  const [toastMsg, setToastMsg] = useState<{ m: string; e?: boolean } | null>(null);

  const loadMe = useCallback(() => {
    api('/api/panel/me')
      .then((d) => {
        setMe({ session: d.session, hubs: d.hubs, setup: d.setup });
        setState(kind === 'admin' && d.session.role !== 'admin' ? 'wrong' : 'ready');
      })
      .catch(() => setState('login'));
  }, [kind]);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  useEffect(() => {
    document.title = `${title} · Matelio ${kind === 'admin' ? 'Admin' : 'Hub'}`;
  }, [title, kind]);

  const toast = useCallback((m: string, e?: boolean) => {
    setToastMsg({ m, e });
    setTimeout(() => setToastMsg(null), 3200);
  }, []);

  if (state === 'loading') return <div className="mp" style={{ alignItems: 'center', justifyContent: 'center' }}><span className="mp-muted">Loading…</span></div>;
  if (state === 'login') return <Login kind={kind} onDone={loadMe} />;
  if (state === 'wrong')
    return (
      <div className="mp" style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
        <b className="mp-strong">This account is for the Hub panel.</b>
        <Link className="mp-btn primary" href="/hub">Open the Hub panel</Link>
      </div>
    );

  const { session, hubs, setup } = me!;
  const hubName = (id?: string | null) => hubs.find((h) => h.id === id)?.name || id || '—';
  const nav = NAV[kind];
  const logout = async () => {
    await api('/api/panel/auth', { body: { action: 'logout' } }).catch(() => {});
    setState('login');
  };

  return (
    <PanelCtx.Provider value={{ session, hubs, setup, hubName, toast, reloadMe: loadMe }}>
      <div className="mp">
        <aside className="mp-side">
          <div className="mp-brand">
            <Link href={kind === 'admin' ? '/admin' : '/hub'} aria-label="Matelio home">
              <img src="/logo-white.svg" alt="Matelioverse" />
            </Link>
            <div className="mp-brand-tag">{kind === 'admin' ? 'Admin' : 'Dark store'}</div>
            {kind === 'hub' && <div className="mp-brand-hub">{hubName(session.hub_id)} hub</div>}
          </div>
          <nav className="mp-nav">
            {nav.map((n) => (
              <React.Fragment key={n.key}>
                {n.group && <div className="mp-nav-group">{n.group}</div>}
                <Link href={n.href} className={active === n.key ? 'on' : ''}>
                  <n.icon />
                  {n.label}
                </Link>
              </React.Fragment>
            ))}
            {session.role === 'admin' && (
              <>
                <div className="mp-nav-group">Switch</div>
                <Link href={kind === 'admin' ? '/hub' : '/admin'}>
                  {kind === 'admin' ? <ListChecks /> : <LayoutDashboard />}
                  {kind === 'admin' ? 'Hub panel' : 'Admin panel'}
                </Link>
              </>
            )}
          </nav>
          <div className="mp-side-foot">
            <b>{session.name}</b>
            <span>{session.email}</span>
            <br />
            <button onClick={logout}>Sign out</button>
          </div>
        </aside>

        <div className="mp-main">
          <header className="mp-top">
            <img className="mp-top-logo" src="/logo.svg" alt="Matelioverse" />
            <div>
              <h1>{title}</h1>
              {sub && <div className="mp-sub">{sub}</div>}
            </div>
            <div className="mp-top-right">{actions}</div>
          </header>

          {setup.database !== 'supabase' && (
            <div className={`mp-banner ${setup.database === 'none' ? 'warn' : 'info'}`}>
              {setup.database === 'none' ? <AlertTriangle size={16} /> : <Info size={16} />}
              <span>
                {setup.database === 'none'
                  ? 'The database is not connected, so orders are not being saved. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see docs/PANELS_SETUP.md).'
                  : 'Trial mode on this computer: data is kept in a local file. Connect Supabase before going live.'}
              </span>
            </div>
          )}

          <div className="mp-body">{children}</div>
        </div>

        <nav className="mp-mobile-nav">
          {nav.slice(0, 6).map((n) => (
            <Link key={n.key} href={n.href} className={active === n.key ? 'on' : ''}>
              <n.icon />
              {n.label.split(' ')[0]}
            </Link>
          ))}
        </nav>

        {toastMsg && <div className={`mp-toast ${toastMsg.e ? 'err' : ''}`}>{toastMsg.m}</div>}
      </div>
    </PanelCtx.Provider>
  );
}

function Login({ kind, onDone }: { kind: Kind; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [token, setToken] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const d = await api('/api/panel/auth', { body: { action: 'send', email } });
      setToken(d.token);
      setMsg(d.devCode ? `${d.message} Code: ${d.devCode}` : d.message);
      setStep('code');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api('/api/panel/auth', { body: { action: 'verify', email, code, token } });
      onDone();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mp">
      <div className="mp-login">
        <div className="mp-login-art">
          <img src="/logo-white.svg" alt="Matelioverse" />
          <div>
            <h2>
              {kind === 'admin' ? <>Every order, hub and rupee. <span>One screen.</span></> : <>Pick. Pack. Dispatch. <span>On time.</span></>}
            </h2>
            <p>{kind === 'admin' ? 'Matelio head office: live orders, hubs, stock, quotes, payments and reports.' : 'The Matelio dark store panel for hub staff: live order queue, pick lists by rack, dispatch and stock.'}</p>
          </div>
          <span className="mp-small" style={{ color: '#6f9184' }}>Staff only · Matelioverse, backed by BuilditIndia</span>
          <img className="shape" src="/favicon.svg" alt="" aria-hidden />
        </div>
        <div className="mp-login-form">
          <div className="mp-login-box">
            <img src="/logo.svg" alt="Matelioverse" style={{ height: 24, marginBottom: 28 }} />
            <h1>{kind === 'admin' ? 'Admin sign in' : 'Hub staff sign in'}</h1>
            <p className="mp-muted" style={{ marginTop: 0, marginBottom: 22 }}>We will email you a 6-digit code.</p>
            {step === 'email' ? (
              <form onSubmit={send}>
                <div className="mp-field">
                  <label className="mp-label" htmlFor="em">Work email</label>
                  <input id="em" className="mp-input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@matelioverse.com" />
                </div>
                <button className="mp-btn primary big" style={{ width: '100%' }} disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
              </form>
            ) : (
              <form onSubmit={verify}>
                {msg && <div className="mp-banner info" style={{ margin: '0 0 14px' }}>{msg}</div>}
                <div className="mp-field">
                  <label className="mp-label" htmlFor="cd">6-digit code sent to {email}</label>
                  <input id="cd" className="mp-input mp-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
                </div>
                <button className="mp-btn primary big" style={{ width: '100%' }} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
                <button type="button" className="mp-btn ghost" style={{ width: '100%', marginTop: 8 }} onClick={() => { setStep('email'); setCode(''); setMsg(null); }}>Use a different email</button>
              </form>
            )}
            {err && <div className="mp-banner warn" style={{ margin: '14px 0 0' }}>{err}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
