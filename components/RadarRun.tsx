'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Botón para actualizar el radar ahora: trae lo nuevo y escribe el reporte (tarda 1 a 3 minutos). */
export function RadarRun({ disabled, reason }: { disabled?: boolean; reason?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const router = useRouter();
  return (
    <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
      <button
        className="btn primary"
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true); setMsg('');
          try {
            const r = await fetch('/api/radar', { method: 'POST' });
            const j = await r.json().catch(() => ({}));
            if (j.ok) { setMsg(j.reused ? 'Listo: reporte nuevo con lo leído hoy.' : `Listo: ${j.posts ?? 0} publicaciones leídas.`); router.refresh(); }
            else setMsg(j.error ?? 'No se pudo actualizar.');
          } catch { setMsg('No se pudo conectar. Vuelve a intentarlo.'); }
          finally { setBusy(false); }
        }}
      >
        {busy ? <><span className="spin" aria-hidden="true" />Leyendo cuentas…</> : 'Actualizar radar ahora'}
      </button>
      {(msg || (disabled && reason)) && <span className="muted small">{msg || reason}</span>}
    </div>
  );
}
