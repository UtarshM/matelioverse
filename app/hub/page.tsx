'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { HubPicker } from '@/components/Panel/useHub';
import { HubQueue } from '@/components/Panel/HubScreens';

export default function Page() {
  return (
    <PanelShell kind="hub" active="queue" title="Order queue" sub="New orders ring here. Work left to right." actions={<HubPicker />}>
      <HubQueue />
    </PanelShell>
  );
}
