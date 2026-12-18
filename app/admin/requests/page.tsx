'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminRequests } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="requests" title="Support & requests" sub="Account deletion requests">
      <AdminRequests />
    </PanelShell>
  );
}
