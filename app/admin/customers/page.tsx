'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminCustomers } from '@/components/Panel/AdminScreens';

export default function Page() {
  return (
    <PanelShell kind="admin" active="customers" title="Customers" sub="Everyone who has ordered">
      <AdminCustomers />
    </PanelShell>
  );
}
