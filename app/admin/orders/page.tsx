'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminOrders } from '@/components/Panel/AdminScreens';

function Inner() {
  const status = useSearchParams()?.get('status') || undefined;
  return <AdminOrders initialStatus={status} />;
}

export default function Page() {
  return (
    <PanelShell kind="admin" active="orders" title="Orders" sub="Every order from the app and website">
      <Suspense fallback={null}><Inner /></Suspense>
    </PanelShell>
  );
}
