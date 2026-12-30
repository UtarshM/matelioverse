'use client';

import { useEffect, useState } from 'react';
import { usePanel } from './PanelShell';

const KEY = 'mt_panel_hub';
const EVT = 'mt-panel-hub';

/** The hub being worked on: hub staff → their own hub; admins → the one picked in the top bar. */
export function useHub() {
  const { session, hubs } = usePanel();
  const [hub, setHub] = useState<string>(() => session.hub_id || hubs[0]?.id || 'ahmedabad');
  useEffect(() => {
    if (session.role === 'hub' && session.hub_id) return setHub(session.hub_id);
    const saved = localStorage.getItem(KEY);
    if (saved && hubs.some((h) => h.id === saved)) setHub(saved);
    const on = () => setHub(localStorage.getItem(KEY) || hubs[0].id);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, [session, hubs]);
  return hub;
}

export function HubPicker() {
  const { session, hubs } = usePanel();
  const hub = useHub();
  if (session.role === 'hub') return null;
  return (
    <select
      className="mp-select"
      style={{ width: 220 }}
      value={hub}
      aria-label="Hub"
      onChange={(e) => {
        localStorage.setItem(KEY, e.target.value);
        window.dispatchEvent(new Event(EVT));
      }}
    >
      {hubs.map((h) => (
        <option key={h.id} value={h.id}>
          {h.name} hub
        </option>
      ))}
    </select>
  );
}
