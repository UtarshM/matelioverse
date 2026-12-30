import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Matelioverse and the Matelio app collect, use and delete your information.',
};

const UPDATED = '14 December 2026';

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: '1. Who we are',
    body: (
      <p>
        Matelioverse (&ldquo;we&rdquo;, &ldquo;us&rdquo;), backed by BuilditIndia, BuilditIndia HQ, Lubi Corporate Rd, opp.
        Ratnam Auram, Zundal, Ahmedabad, Gujarat 382421, India. This policy covers the Matelio Android app and the website
        qk.matelioverse.com.
      </p>
    ),
  },
  {
    title: '2. Information we collect',
    body: (
      <ul>
        <li>
          <b>Account details you give us:</b> name, email address, mobile number, account type (contractor, dealer, engineer,
          site in-charge), and optionally business name, city and GSTIN.
        </li>
        <li>
          <b>Order and quote details:</b> items, quantities, site delivery address, chosen hub and payment method (cash or UPI
          on delivery), and the materials in any BOQ / quote request.
        </li>
        <li>
          We do <b>not</b> collect your precise location, contacts, photos, files or advertising identifiers, and we do not
          show ads.
        </li>
      </ul>
    ),
  },
  {
    title: '3. How we use it',
    body: (
      <ul>
        <li>To sign you in with a one-time code sent to your email.</li>
        <li>To process orders and quotes, deliver materials and issue GST invoices.</li>
        <li>To call or message you about your orders, quotes and support requests.</li>
      </ul>
    ),
  },
  {
    title: '4. Who we share it with',
    body: (
      <ul>
        <li>Our delivery staff and hubs, only what they need to deliver (name, phone, site address).</li>
        <li>
          Service providers that run our systems on our behalf: Amazon Web Services (website hosting), Google (email
          delivery), Supabase (login) and Expo (app updates). If you choose to send an order on WhatsApp, WhatsApp carries it.
        </li>
        <li>We never sell your personal information.</li>
      </ul>
    ),
  },
  {
    title: '5. Security',
    body: <p>All information is sent over encrypted connections (HTTPS). Login codes expire after 10 minutes.</p>,
  },
  {
    title: '6. Keeping and deleting your data',
    body: (
      <p>
        We keep your information while your account is active and as long as tax law requires for invoices. You can delete
        your account at any time in the app (Account → Delete account), on our{' '}
        <Link href="/delete-account">account deletion page</Link>, or by emailing hello@matelioverse.com. We delete your data
        within 30 days, except invoice records we must keep by law.
      </p>
    ),
  },
  {
    title: '7. Children',
    body: <p>Matelioverse is for adults buying building materials and is not intended for anyone under 18.</p>,
  },
  {
    title: '8. Changes and contact',
    body: (
      <p>
        We will update this page if our practices change. Questions: hello@matelioverse.com · +91 98249 39888.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <div style={{ background: '#F8FAFC', minHeight: '80vh', padding: '32px 0 60px' }}>
      <div className="site-container" style={{ maxWidth: 820 }}>
        <h1 style={{ fontSize: 30, fontWeight: 900, color: '#0F172A', marginBottom: 6 }}>Privacy Policy</h1>
        <p style={{ color: '#64748B', fontSize: 14, marginBottom: 24 }}>Last updated: {UPDATED}</p>
        <div
          className="legal-body"
          style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 16, padding: '24px 22px', lineHeight: 1.65, color: '#334155', fontSize: 15 }}
        >
          {sections.map((s) => (
            <section key={s.title} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>{s.title}</h2>
              {s.body}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
