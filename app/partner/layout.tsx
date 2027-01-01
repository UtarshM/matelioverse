import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Become a Dealer',
  description: 'Apply for a Matelioverse dealership in your city.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
