'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminCatalogue } from '@/components/Panel/AdminScreens2';

export default function Page() {
  return (
    <PanelShell kind="admin" active="catalogue" title="Catalogue" sub="Prices and what is on sale">
      <AdminCatalogue />
    </PanelShell>
  );
}
