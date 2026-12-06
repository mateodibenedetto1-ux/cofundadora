'use client';

import { useActionState, useEffect, useRef } from 'react';
import { nuevaIdea } from '@/lib/hub-actions';

export function IdeaForm() {
  const [state, action, pending] = useActionState(nuevaIdea, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state && 'ok' in state) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="panel panel-pad">
      <div className="field">
        <input className="input" type="text" name="idea" placeholder="La idea, en una línea" autoComplete="off" />
        <textarea className="textarea" name="detalle" rows={4} placeholder="Contexto, de dónde salió, cómo lo dirías (opcional)" />
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" disabled={pending}>{pending ? 'Guardando…' : 'Guardar idea'}</button>
      </div>
      {state && 'error' in state && <p className="ch-error">{state.error}</p>}
      {state && 'ok' in state && <p className="ch-ok">Guardada en la Bandeja de ideas.</p>}
    </form>
  );
}
