import type { Metadata } from 'next';
import Link from 'next/link';
import { WEB_FREE_DELIVERY_FROM, rupees, webDeliveryFee } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Delivery',
  description: 'How delivery works at Matelioverse: delivery charges, how your order is confirmed and how to get help.',
};

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: 'How your order is confirmed',
    body: <p>After you place an order, our team contacts you to confirm stock, the final price and the delivery time. Each product page shows its own delivery information.</p>,
  },
  {
    title: 'Delivery charges on this website',
    body: (
      <p>
        Delivery is free for orders of {rupees(WEB_FREE_DELIVERY_FROM)} or more. Below that, delivery costs {rupees(webDeliveryFee(1))}. The cart
        shows the charge before you order. The Matelio app shows its own delivery charge in the cart.
      </p>
    ),
  },
  {
    title: 'Prices',
    body: <p>All prices include GST.</p>,
  },
  {
    title: 'Before the delivery arrives',
    body: <p>Please give the full site address and a mobile number that someone at the site will answer. Use the gate note at checkout if the driver needs to know about access or unloading.</p>,
  },
  {
    title: 'Something wrong with your delivery?',
    body: (
      <p>
        Call or WhatsApp us on <a href="tel:+919824939888">+91 98249 39888</a> with your order number and a photo, or use our{' '}
        <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
];

export default function DeliveryPage() {
  return (
    <div style={{ background: '#F8FAFC', minHeight: '80vh', padding: '32px 0 60px' }}>
      <div className="site-container" style={{ maxWidth: 820 }}>
        <h1 style={{ fontSize: 30, fontWeight: 900, color: '#0F172A', marginBottom: 24 }}>Delivery</h1>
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
