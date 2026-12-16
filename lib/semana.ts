import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { supabaseAdmin } from './supabase/admin';
import { nuevaPropuesta, piezasDeSemana } from './notion-content';
import { clip, wellFormed } from './text';

type Item = { titulo: string; formato: string; intencion: string; hook: string; angulo: string; cuerpo: string };

/** Lunes de la semana que se propone (hora Argentina): domingo → el lunes siguiente; lunes → ese mismo día. */
export function lunesDePropuesta(now = new Date()) {
  const ar = new Date(now.getTime() - 3 * 3600_000);
  const dow = ar.getUTCDay();
  const add = dow === 1 ? 0 : (8 - dow) % 7 || 7;
  ar.setUTCDate(ar.getUTCDate() + add);
  return ar.toISOString().slice(0, 10);
}

const ai = () => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Falta ANTHROPIC_API_KEY.');
  return new Anthropic({ apiKey: key });
};

async function streamText(params: Anthropic.MessageStreamParams, minChars = 1, sinRazonar = false) {
  // Sin razonamiento previo: si no, se come los tokens y la semana sale cortada o vacía
  const s = ai().messages.stream(sinRazonar ? { ...params, thinking: { type: 'between_tools' } } : params);
  let out = '';
  for await (const ev of s) if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') out += ev.delta.text;
  const m = await s.finalMessage();
  if (out.trim().length < minChars || m.stop_reason === 'max_tokens') {
    throw new Error(`La IA no terminó el texto (motivo: ${m.stop_reason}; bloques: ${m.content.map((b) => b.type).join(', ') || 'ninguno'}; tokens de salida: ${m.usage.output_tokens}; caracteres: ${out.length}).`);
  }
  return out;
}

/** Separa un documento de propuestas en piezas y crea cada una en el Calendario Val. */
export async function enviarSemana(texto: string, semana = lunesDePropuesta()) {
  const raw = (await streamText({
    model: process.env.ANTHROPIC_EXTRACT_MODEL || 'claude-haiku-5-5',
    max_tokens: 16000,
    system: 'Separas un documento de propuestas de contenido en piezas. Respondes SOLO con un array JSON válido, sin texto alrededor ni bloques de código.',
    messages: [{ role: 'user', content: wellFormed(`Devuelve un array con una entrada por cada pieza propuesta (no incluyas la introducción ni el resumen). Campos:\n- titulo: el título de la pieza, sin numeración ni símbolos\n- formato: exactamente uno de "Reel", "Historias", "Carrusel", "Email"\n- intencion: exactamente uno de "Cautivar", "Conectar", "Convertir"\n- hook: el hook o primera frase propuesta\n- angulo: el ángulo y la estructura en 1 a 3 frases\n- cuerpo: todo el texto de esa pieza tal cual aparece en el documento (en Markdown)\n\nDocumento:\n\n${texto}`) }],
  })).trim().replace(/^```(?:json)?/, '').replace(/```$/, '');
  let items: Item[];
  try { items = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1)); } catch { throw new Error('No pude separar las piezas. Vuelve a intentarlo.'); }
  if (!Array.isArray(items) || !items.length) throw new Error('No encontré piezas en el documento.');
  let creadas = 0; const fallas: string[] = [];
  for (let i = 0; i < items.length; i += 4) {
    await Promise.all(items.slice(i, i + 4).map(async (it) => {
      try { await nuevaPropuesta(it.titulo || 'Propuesta', it.formato || null, it.cuerpo || '', { intencion: it.intencion, hook: it.hook, angulo: it.angulo, semana }); creadas++; }
      catch (e) { fallas.push(`${it.titulo}: ${e instanceof Error ? e.message.slice(0, 120) : 'error'}`); }
    }));
  }
  return { creadas, total: items.length, semana, error: fallas.length ? fallas.join(' · ') : undefined };
}

/** Propuestas automáticas del domingo: la Cofundadora escribe la semana con el último informe y el radar, y la manda a Propuestas. */
export async function propuestasAutomaticas(semanaPedida?: string) {
  const semana = semanaPedida ?? lunesDePropuesta();
  const ya = await piezasDeSemana(semana);
  if (ya >= 8) return { skipped: true, semana, ya };

  const [{ VAL_BRAIN }, { FRAMEWORK_CONTENIDO }, { valGenByKey }] = await Promise.all([import('./val-brain'), import('./magna-docs'), import('./generators-val')]);
  const gen = valGenByKey('semana');
  if (!gen) throw new Error('Falta el generador de la semana.');
  const sb = supabaseAdmin();
  const [{ data: radar }, { data: informe }] = await Promise.all([
    sb.from('documents').select('title, body_md').like('title', 'Radar%').neq('body_md', '').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    sb.from('documents').select('title, body_md').like('title', 'Informe de la cuenta%').neq('body_md', '').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const system: Anthropic.TextBlockParam[] = [
    { type: 'text', text: `${VAL_BRAIN}\n\n<framework_contenido_magnifico_oficial>\n${FRAMEWORK_CONTENIDO}\n</framework_contenido_magnifico_oficial>`, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: wellFormed(`Escribes las propuestas de contenido de la semana para la cuenta de Val (Seres Magnéticos). No hagas preguntas: decide con criterio. Pasa la prueba de voz antes de entregar. Entrega en Markdown.\n\nFormato pedido: ${gen.title}. ${gen.guide}${informe ? `\n\n<ultimo_informe_de_la_cuenta titulo="${informe.title}">\n${clip(String(informe.body_md), 10000)}\n</ultimo_informe_de_la_cuenta>` : ''}${radar ? `\n\n<ultimo_radar titulo="${radar.title}">\n${clip(String(radar.body_md), 12000)}\n</ultimo_radar>` : ''}`) },
  ];
  const texto = await streamText({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 14000,
    system,
    messages: [{ role: 'user', content: `Semana del lunes ${semana}. Momento del negocio: Semana normal (MAGNA abierta a aplicaciones). Usa lo que dice el último informe (qué repetir, qué dejar, qué probar) y las ideas del radar.` }],
  }, 4000, true);
  if (!texto.trim()) throw new Error('La IA no devolvió propuestas.');
  await sb.from('documents').insert({ org_id: (await sb.from('organizations').select('id').eq('kind', 'agency').limit(1).maybeSingle()).data?.id, kind: 'nota', title: `Propuestas de la semana · ${semana}`, body_md: texto, visible_to_client: false });
  return { ...(await enviarSemana(texto, semana)), skipped: false };
}
