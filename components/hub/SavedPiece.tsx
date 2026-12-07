'use client';

import { useState } from 'react';
import { mandarAPropuestas, mandarSemana } from '@/lib/hub-actions';

const formatoDe = (t: string) => (/reel/i.test(t) ? 'Reel' : /historia/i.test(t) ? 'Historias' : /carrusel/i.test(t) ? 'Carrusel' : /newsletter/i.test(t) ? 'Email' : null);

/** Pieza guardada: se abre ahí mismo y se puede mandar a Propuestas (al tablero y a Notion). */
export function SavedPiece({ title, body, html, date }: { title: string; body: string; html: string; date: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const semana = /propuestas de la semana/i.test(title);
  const send = async () => {
    setBusy(true);
    setNote(semana ? 'Separando las piezas y mandándolas a Propuestas…' : 'Mandando a Propuestas…');
    const r = semana ? await mandarSemana(body) : await mandarAPropuestas(title, formatoDe(title), body);
    setNote(r.ok ? (semana && 'creadas' in r ? `Listo: ${r.creadas} piezas están en Propuestas` : 'Listo: está en Propuestas') : `No se pudo: ${r.error}`);
    setBusy(false);
  };
  return (
    <div className="panel panel-pad">
      <div className="row between wrap" style={{ gap: 8 }}>
        <div><b>{title}</b> <span className="muted small">· {date}</span></div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn sm" onClick={() => setOpen((o) => !o)}>{open ? 'Cerrar' : 'Abrir'}</button>
          <button type="button" className="btn sm primary" onClick={send} disabled={busy}>Mandar a Propuestas</button>
        </div>
      </div>
      {note && <p className="small" style={{ color: 'var(--ok)', marginTop: 8 }}>{note}</p>}
      {open && <div className="ai-md" style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}
