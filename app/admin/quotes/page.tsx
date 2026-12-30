'use client';
import PanelShell from '@/components/Panel/PanelShell';
import { AdminQuotes } from '@/components/Panel/AdminScreens';

export default function Page() {
  return (
    <PanelShell kind="admin" active="quotes" title="Quotes (BOQ)" sub="Bulk quote requests from contractors">
      <AdminQuotes />
    </PanelShell>
  );
}
