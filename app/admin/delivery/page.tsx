'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminDelivery } from '@/components/Panel/AdminScreens';

export default function Page() {
  return (
    <PanelShell kind="admin" active="delivery" title="Delivery" sub="Trips, vehicles and drivers">
      <AdminDelivery />
    </PanelShell>
  );
}
