'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { getViewer } from './data';
import { enviarSemana } from './semana';
import { decidir, guardarIdea, moverEstado, nuevaPropuesta, PASOS_VAL, NOTION_TAG, type Decision } from './notion-content';

const BASE = '/panel/crear';
async function staff() {
  const v = await getViewer();
  return !!v?.isStaff;
}

export async function decidirPieza(_: unknown, form: FormData) {
  if (!(await staff())) return { error: 'Sin acceso.' };
  const id = String(form.get('id') ?? '');
  const decision = String(form.get('decision') ?? '') as Exclude<Decision, 'Propuesta'>;
  const comentario = String(form.get('comentario') ?? '');
  if (!id || !['Aprobada', 'Ajustar', 'Descartada'].includes(decision)) return { error: 'Falta la decisión.' };
  if (decision === 'Ajustar' && !comentario.trim()) return { error: 'Cuéntale a la Cofundadora qué ajustar.' };
  try { await decidir(id, decision, comentario); } catch { return { error: 'No se pudo guardar en Notion. Inténtalo de nuevo.' }; }
  revalidateTag(NOTION_TAG);
  revalidatePath(BASE);
  return { ok: decision };
}

export async function nuevaIdea(_: unknown, form: FormData) {
  if (!(await staff())) return { error: 'Sin acceso.' };
  const idea = String(form.get('idea') ?? '').trim();
  const detalle = String(form.get('detalle') ?? '').trim();
  if (!idea) return { error: 'Escribe la idea, aunque sea en una línea.' };
  try { await guardarIdea(idea, detalle); } catch { return { error: 'No se pudo guardar en Notion. Inténtalo de nuevo.' }; }
  revalidateTag(NOTION_TAG);
  revalidatePath(BASE);
  return { ok: true };
}

export async function moverPieza(_: unknown, form: FormData) {
  if (!(await staff())) return { error: 'Sin acceso.' };
  const id = String(form.get('id') ?? '');
  const estado = String(form.get('estado') ?? '');
  if (!id || !(PASOS_VAL as readonly string[]).includes(estado)) return { error: 'Falta el estado.' };
  try { await moverEstado(id, estado as (typeof PASOS_VAL)[number]); } catch { return { error: 'No se pudo guardar en Notion. Inténtalo de nuevo.' }; }
  revalidateTag(NOTION_TAG);
  revalidatePath(BASE);
  revalidatePath(`${BASE}/pieza/${id}`);
  return { ok: estado };
}

/** "Mandar a propuestas" desde Crear: la pieza entra al Calendario Val como propuesta. */
export async function mandarAPropuestas(titulo: string, formato: string | null, cuerpo: string) {
  if (!(await staff())) return { ok: false, error: 'Sin acceso.' };
  try { await nuevaPropuesta(titulo, formato, cuerpo); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'No se pudo guardar en Notion.' }; }
  revalidateTag(NOTION_TAG);
  revalidatePath(BASE);
  return { ok: true };
}

/** "Mandar las 16 a Propuestas": separa la semana generada en piezas y crea cada una en el Calendario Val. */
export async function mandarSemana(texto: string) {
  if (!(await staff())) return { ok: false, error: 'Sin acceso.' };
  try {
    const r = await enviarSemana(texto);
    revalidateTag(NOTION_TAG);
    revalidatePath(BASE);
    return { ok: r.creadas > 0, creadas: r.creadas, total: r.total, error: r.error };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'No se pudo mandar.' }; }
}
