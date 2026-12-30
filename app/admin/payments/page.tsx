'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminPayments } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="payments" title="Payments" sub="Cash and UPI collected">
      <AdminPayments />
    </PanelShell>
  );
}
