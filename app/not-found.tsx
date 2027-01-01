import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div style={{ background: '#F8FAFC', minHeight: '60vh', padding: '64px 20px', textAlign: 'center' }}>
      <h1 style={{ fontSize: 28, fontWeight: 900, color: '#0F172A', marginBottom: 8 }}>We could not find this page</h1>
      <p style={{ color: '#475569', fontSize: 15, marginBottom: 24 }}>The product may have moved. Try the search above, or look through the catalogue.</p>
      <Link href="/categories" style={{ display: 'inline-block', background: '#F97938', color: '#0F172A', fontWeight: 800, padding: '12px 22px', borderRadius: 12 }}>
        See all products
      </Link>
    </div>
  );
}
