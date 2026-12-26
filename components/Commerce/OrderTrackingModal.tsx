'use client';

import React, { useState } from 'react';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Order status comes from the team by phone or WhatsApp: the website has no live tracking. */
export default function OrderTrackingModal({ isOpen, onClose }: OrderTrackingModalProps) {
  const [orderNo, setOrderNo] = useState('');

  if (!isOpen) return null;

  const text = `Hello Matelioverse, please send me the status of my order${orderNo.trim() ? ` ${orderNo.trim()}` : ''}.`;

  return (
    <div
      className="standard-modal-overlay active"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ zIndex: 99999 }}
    >
      <div className="standard-modal-card" style={{ maxWidth: 460 }} role="dialog" aria-label="Track your order">
        <div className="standard-modal-header">
          <h3 style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', margin: 0 }}>🚚 Track your order</h3>
          <button type="button" className="cart-drawer-close" onClick={onClose} aria-label="Close tracking">
            ✕
          </button>
        </div>
        <div className="standard-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13.5, color: '#475569', margin: 0, lineHeight: 1.5 }}>
            Our team tells you where your order is and when it arrives. Have your order number ready.
          </p>
          <label style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
            Order number
            <input
              type="text"
              value={orderNo}
              maxLength={40}
              onChange={(e) => setOrderNo(e.target.value)}
              placeholder="e.g. MAT-261226-1234"
              style={{ width: '100%', marginTop: 6, border: '1.5px solid #CBD5E1', padding: '10px 12px', borderRadius: 10, fontSize: 14 }}
            />
          </label>
          <a
            href={`https://wa.me/919824939888?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ background: '#25D366', color: '#0B3D1E', fontWeight: 800, fontSize: 14, padding: '12px 16px', borderRadius: 10, textAlign: 'center', textDecoration: 'none' }}
          >
            💬 Ask on WhatsApp
          </a>
          <a
            href="tel:+919824939888"
            style={{ background: '#F1F5F9', color: '#0F172A', fontWeight: 700, fontSize: 14, padding: '12px 16px', borderRadius: 10, textAlign: 'center', textDecoration: 'none' }}
          >
            📞 Call +91 98249 39888
          </a>
        </div>
      </div>
    </div>
  );
}
