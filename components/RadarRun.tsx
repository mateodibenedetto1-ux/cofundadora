'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Botón para actualizar el radar ahora: trae lo nuevo y escribe el reporte (tarda 1 a 3 minutos). */
export function RadarRun({ disabled, reason, endpoint = '/api/radar', label = 'Actualizar radar ahora', busyLabel = 'Leyendo cuentas…' }: { disabled?: boolean; reason?: string; endpoint?: string; label?: string; busyLabel?: string }) {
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
            const r = await fetch(endpoint, { method: 'POST' });
            const j = await r.json().catch(() => ({}));
            if (j.ok) { setMsg(j.skipped ? 'Ya hay propuestas para esta semana.' : j.creadas != null ? `Listo: ${j.creadas} propuestas nuevas en el tablero.` : j.title && j.posts === undefined ? `Listo: ${j.title}.` : j.reused ? 'Listo: reporte nuevo con lo leído hoy.' : `Listo: ${j.posts ?? 0} publicaciones leídas.`); router.refresh(); }
            else setMsg(j.error ?? 'No se pudo actualizar.');
          } catch { setMsg('No se pudo conectar. Vuelve a intentarlo.'); }
          finally { setBusy(false); }
        }}
      >
        {busy ? <><span className="spin" aria-hidden="true" />{busyLabel}</> : label}
      </button>
      {(msg || (disabled && reason)) && <span className="muted small">{msg || reason}</span>}
    </div>
  );
}
