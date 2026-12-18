'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminDashboard } from '@/components/Panel/AdminScreens';

export default function Page() {
  return (
    <PanelShell kind="admin" active="dashboard" title="Dashboard" sub="Today across Matelio">
      <AdminDashboard />
    </PanelShell>
  );
}
