'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { HubPicker } from '@/components/Panel/useHub';
import { HubStock } from '@/components/Panel/HubScreens';

export default function Page() {
  return (
    <PanelShell kind="hub" active="stock" title="Stock" sub="On hand, held for open orders, and free to sell" actions={<HubPicker />}>
      <HubStock />
    </PanelShell>
  );
}
