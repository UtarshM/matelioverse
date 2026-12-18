'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { HubPicker } from '@/components/Panel/useHub';
import { HubSettingsScreen } from '@/components/Panel/HubScreens';

export default function Page() {
  return (
    <PanelShell kind="hub" active="settings" title="Hub settings" actions={<HubPicker />}>
      <HubSettingsScreen />
    </PanelShell>
  );
}
