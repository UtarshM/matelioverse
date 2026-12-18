'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminHubs } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="hubs" title="Hubs" sub="Dark stores: open, fees and delivery promise">
      <AdminHubs />
    </PanelShell>
  );
}
