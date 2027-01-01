import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Contact the Matelioverse team in Ahmedabad about orders, deliveries and bulk material.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
