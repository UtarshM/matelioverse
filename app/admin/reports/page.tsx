'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminReports } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="reports" title="Reports" sub="Sales, operations and customers">
      <AdminReports />
    </PanelShell>
  );
}
