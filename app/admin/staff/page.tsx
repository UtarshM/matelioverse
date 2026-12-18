'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminStaff } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="staff" title="Staff & audit" sub="Who can sign in, and who changed what">
      <AdminStaff />
    </PanelShell>
  );
}
