'use client';

import { useState, type ReactNode } from 'react';

/** Pestañas que cambian al instante: todo viene cargado y solo se muestra la elegida. */
export function HubTabs({ tabs, initial }: { tabs: { k: string; label: string; count?: number; body: ReactNode }[]; initial: string }) {
  const [tab, setTab] = useState(initial);
  const go = (k: string) => {
    setTab(k);
    const u = new URL(window.location.href);
    u.searchParams.set('t', k);
    window.history.replaceState(null, '', u.pathname + u.search);
  };
  return (
    <>
      <div className="chips" style={{ marginBottom: 20 }}>
        {tabs.map((t) => (
          <button key={t.k} type="button" onClick={() => go(t.k)} className={`chip ${t.k === tab ? 'on' : ''}`}>
            {t.label}{t.count ? <span> {t.count}</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.k} hidden={t.k !== tab}>{t.body}</div>)}
    </>
  );
}
