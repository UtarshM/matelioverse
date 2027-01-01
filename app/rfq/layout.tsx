import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Get a Quote for Your Material List',
  description: 'Send your material list (BOQ) for a bulk or project quote.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
