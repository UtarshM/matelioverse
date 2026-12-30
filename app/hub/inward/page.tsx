'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { HubPicker } from '@/components/Panel/useHub';
import { HubInward } from '@/components/Panel/HubScreens';

export default function Page() {
  return (
    <PanelShell kind="hub" active="inward" title="Goods received" sub="Record deliveries and put them away on racks" actions={<HubPicker />}>
      <HubInward />
    </PanelShell>
  );
}
