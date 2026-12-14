import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Delete Account',
  description: 'Request deletion of your Matelio app and Matelioverse website account and data.',
};

export default function DeleteAccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
