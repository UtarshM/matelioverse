'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

export default function MobileBottomNav({ onOpenAccount }: { onOpenAccount: () => void }) {
  const { isLoggedIn } = useAuth();
  const pathname = usePathname();
  const { cartCount, setIsCartOpen } = useCart();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      <Link href="/" className={`mob-nav-tab ${pathname === '/' ? 'active' : ''}`}>
        <svg className="mob-tab-icon" viewBox="0 0 24 24" fill="currentColor" width="22" height="22" style={{ width: 22, height: 22, flexShrink: 0 }}>
          <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
        </svg>
        <span>Home</span>
      </Link>

      <Link href="/categories" className={`mob-nav-tab ${pathname?.startsWith('/categories') ? 'active' : ''}`}>
        <svg className="mob-tab-icon" viewBox="0 0 24 24" fill="currentColor" width="22" height="22" style={{ width: 22, height: 22, flexShrink: 0 }}>
          <path d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z" />
        </svg>
        <span>Catalog</span>
      </Link>

      <Link href="/rfq" className={`mob-nav-tab ${pathname === '/rfq' ? 'active' : ''}`}>
        <svg className="mob-tab-icon" viewBox="0 0 24 24" fill="currentColor" width="22" height="22" style={{ width: 22, height: 22, flexShrink: 0 }}>
          <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
        </svg>
        <span>BOQ Quote</span>
      </Link>

      <button
        type="button"
        className="mob-nav-tab"
        onClick={() => setIsCartOpen(true)}
        style={{ position: 'relative' }}
      >
        <svg className="mob-tab-icon" viewBox="0 0 24 24" fill="currentColor" width="22" height="22" style={{ width: 22, height: 22, flexShrink: 0 }}>
          <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
        </svg>
        <span>Cart</span>
        {cartCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 2,
              right: '25%',
              background: '#EF4444',
              color: '#FFFFFF',
              fontSize: 10,
              fontWeight: 800,
              width: 16,
              height: 16,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {cartCount}
          </span>
        )}
      </button>

      <button type="button" className="mob-nav-tab" onClick={onOpenAccount}>
        <svg className="mob-tab-icon" viewBox="0 0 24 24" fill="currentColor" width="22" height="22" style={{ width: 22, height: 22, flexShrink: 0 }}>
          <path d="M12 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z" />
        </svg>
        <span>{isLoggedIn ? 'Account' : 'Login'}</span>
      </button>
    </nav>
  );
}
