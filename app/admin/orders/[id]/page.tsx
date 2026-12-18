'use client';
import PanelShell from '@/components/Panel/PanelShell';
import OrderDetail from '@/components/Panel/OrderDetail';

export default function Page({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  return (
    <PanelShell kind="admin" active="orders" title="Order" sub={id}>
      <OrderDetail id={id} kind="admin" />
    </PanelShell>
  );
}
