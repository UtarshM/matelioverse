'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminStock } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="stock" title="Stock" sub="Every product at every hub">
      <AdminStock />
    </PanelShell>
  );
}
