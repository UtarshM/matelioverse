'use client';

import React from 'react';
import Link from 'next/link';
import { useDepartments } from '@/lib/useDepartments';

/** Home page: the same categories as in the mobile app. */
export default function ShopCategories() {
  const departments = useDepartments();
  if (!departments.length) return null;

  return (
    <section style={{ padding: '32px 0 12px 0', background: '#FFFFFF' }}>
      <div className="site-container">
        <h2 className="section-title-h2" style={{ fontSize: 26, margin: '0 0 16px 0' }}>
          Shop by Categories
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(140px, 30%), 1fr))', gap: 12 }}>
          {departments.map((d) => (
            <Link
              key={d.slug}
              href={`/categories?category=${d.slug}`}
              style={{ textDecoration: 'none', color: '#0F172A', border: '1px solid #E2E8F0', borderRadius: 14, padding: 10, textAlign: 'center', minWidth: 0 }}
            >
              <img src={d.image} alt="" loading="lazy" style={{ width: '100%', height: 90, objectFit: 'contain', borderRadius: 8, background: '#F8FAFC' }} />
              <span style={{ display: 'block', fontSize: 12, fontWeight: 700, lineHeight: 1.3, marginTop: 8, overflowWrap: 'break-word' }}>{d.name}</span>
              <span style={{ display: 'block', fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                {d.count} {d.count === 1 ? 'product' : 'products'}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
