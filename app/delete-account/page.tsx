'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function DeleteAccountPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [hp, setHp] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    setMessage('');
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, phone, reason, website: hp, source: 'web' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setStatus('done');
      } else {
        setStatus('error');
        setMessage(data.message || 'Could not send the request. Please try again.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Please try again.');
    }
  };

  const input: React.CSSProperties = { width: '100%', border: '1.5px solid #CBD5E1', padding: '11px 14px', borderRadius: 10, fontSize: 15 };
  const label: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 6 };

  return (
    <div style={{ background: '#F8FAFC', minHeight: '80vh', padding: '32px 0 60px' }}>
      <div className="site-container" style={{ maxWidth: 620 }}>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: '#0F172A', marginBottom: 8 }}>Delete your Matelio account</h1>
        <p style={{ color: '#475569', fontSize: 15, lineHeight: 1.6, marginBottom: 20 }}>
          Enter the email or mobile number you use with the Matelio app or this website. We will delete your account, orders
          and quote requests within 30 days, except invoice records we must keep by law, and email you when it is done. You can
          also delete your account inside the app: <b>Profile → Delete account</b>.
        </p>

        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 16, padding: 22 }}>
          {status === 'done' ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{ fontSize: 40 }}>✅</div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0F172A', margin: '8px 0' }}>Request received</h2>
              <p style={{ color: '#475569' }}>We&apos;ll delete your data within 30 days and email you to confirm.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div style={{ marginBottom: 14 }}>
                <label style={label} htmlFor="del-email">Email</label>
                <input id="del-email" type="email" style={input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={label} htmlFor="del-phone">Mobile number</label>
                <input
                  id="del-phone"
                  type="tel"
                  inputMode="numeric"
                  style={input}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit number"
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={label} htmlFor="del-reason">Reason (optional)</label>
                <textarea id="del-reason" style={{ ...input, minHeight: 80 }} value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
              <input type="text" value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999 }} />
              {status === 'error' && <p style={{ color: '#DC2626', fontSize: 14, marginBottom: 12 }}>{message}</p>}
              <button
                type="submit"
                disabled={status === 'sending' || (!email && phone.length !== 10)}
                style={{ width: '100%', background: '#DC2626', color: '#FFFFFF', border: 'none', borderRadius: 10, padding: '13px 16px', fontWeight: 800, fontSize: 15, cursor: 'pointer', opacity: status === 'sending' ? 0.7 : 1 }}
              >
                {status === 'sending' ? 'Sending…' : 'Request account deletion'}
              </button>
            </form>
          )}
        </div>
        <p style={{ color: '#64748B', fontSize: 13, marginTop: 16 }}>
          See our <Link href="/privacy">Privacy Policy</Link>. Questions: hello@matelioverse.com
        </p>
      </div>
    </div>
  );
}
