'use client';

import { useActionState } from 'react';
import { moverPieza } from '@/lib/hub-actions';

/** "Listo": la pieza pasa a Publicado y sale del tablero de Producción. */
export function MarcarListo({ id, big }: { id: string; big?: boolean }) {
  const [state, action, pending] = useActionState(moverPieza, null);
  if (state && 'ok' in state) return <p className="ch-ok small">Listo</p>;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="estado" value="Publicado" />
      <button className={big ? 'btn' : 'btn sm ghost'} disabled={pending} title="Pasa a Publicado y sale de Producción">{pending ? 'Guardando…' : '✓ Listo'}</button>
      {state && 'error' in state && <p className="ch-error">{state.error}</p>}
    </form>
  );
}
