'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { HubPicker } from '@/components/Panel/useHub';
import { HubSummary } from '@/components/Panel/HubScreens';

export default function Page() {
  return (
    <PanelShell kind="hub" active="summary" title="Shift summary" sub="Today at this hub" actions={<HubPicker />}>
      <HubSummary />
    </PanelShell>
  );
}
