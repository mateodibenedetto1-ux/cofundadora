'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { getViewer } from './data';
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

type Item = { titulo: string; formato: string; intencion: string; hook: string; angulo: string; cuerpo: string };

/** "Mandar las 16 a Propuestas": separa la semana generada en piezas y crea cada una en el Calendario Val. */
export async function mandarSemana(texto: string) {
  if (!(await staff())) return { ok: false, error: 'Sin acceso.' };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: false, error: 'Falta ANTHROPIC_API_KEY.' };
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const ai = new Anthropic({ apiKey: key });
  const msg = await ai.messages.create({
    model: process.env.ANTHROPIC_EXTRACT_MODEL || 'claude-haiku-5-5',
    max_tokens: 16000,
    system: 'Separas un documento de propuestas de contenido en piezas. Respondes SOLO con un array JSON válido, sin texto alrededor ni bloques de código.',
    messages: [{ role: 'user', content: `Devuelve un array con una entrada por cada pieza propuesta (no incluyas la introducción ni el resumen). Campos:\n- titulo: el título de la pieza, sin numeración ni símbolos\n- formato: exactamente uno de "Reel", "Historias", "Carrusel", "Email"\n- intencion: exactamente uno de "Cautivar", "Conectar", "Convertir"\n- hook: el hook o primera frase propuesta\n- angulo: el ángulo y la estructura en 1 a 3 frases\n- cuerpo: todo el texto de esa pieza tal cual aparece en el documento (en Markdown)\n\nDocumento:\n\n${texto}` }],
  });
  const raw = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim().replace(/^```(?:json)?/, '').replace(/```$/, '');
  let items: Item[];
  try { items = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1)); } catch { return { ok: false, error: 'No pude separar las piezas. Vuelve a intentarlo.' }; }
  if (!Array.isArray(items) || !items.length) return { ok: false, error: 'No encontré piezas en el documento.' };
  // La semana de propuesta es el lunes que viene
  const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  const semana = d.toISOString().slice(0, 10);
  let creadas = 0; const fallas: string[] = [];
  for (let i = 0; i < items.length; i += 4) {
    await Promise.all(items.slice(i, i + 4).map(async (it) => {
      try { await nuevaPropuesta(it.titulo || 'Propuesta', it.formato || null, it.cuerpo || '', { intencion: it.intencion, hook: it.hook, angulo: it.angulo, semana }); creadas++; }
      catch (e) { fallas.push(`${it.titulo}: ${e instanceof Error ? e.message.slice(0, 120) : 'error'}`); }
    }));
  }
  revalidateTag(NOTION_TAG);
  revalidatePath(BASE);
  return { ok: creadas > 0, creadas, total: items.length, error: fallas.length ? fallas.join(' · ') : undefined };
}
