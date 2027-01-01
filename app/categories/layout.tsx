import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Building Materials Catalogue',
  description: 'Browse sinks, taps, tiles, paints, plumbing, electrical and hardware by category and brand, with prices including GST.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
