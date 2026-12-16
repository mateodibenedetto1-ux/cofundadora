import 'server-only';
import { clip, wellFormed } from './text';
import Anthropic from '@anthropic-ai/sdk';
import { supabaseAdmin } from './supabase/admin';

export type RadarAccount = { id: string; handle: string; name: string | null; kind: 'referente' | 'fundadora'; org_id: string | null; active: boolean };
export type RadarPost = { id: string; handle: string; url: string | null; caption: string | null; type: string | null; posted_at: string | null; likes: number | null; comments: number | null; views: number | null };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

/** Lee los posts recientes de las cuentas con Apify (Instagram no deja leer cuentas ajenas por su API). */
async function fetchFromApify(handles: string[], days: number): Promise<RadarPost[]> {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('Falta conectar Apify (APIFY_TOKEN en Vercel).');
  const res = await fetch(`https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      directUrls: handles.map((h) => `https://www.instagram.com/${h}/`),
      resultsType: 'posts',
      resultsLimit: 10,
      onlyPostsNewerThan: `${days} days`,
    }),
  });
  if (!res.ok) throw new Error(`Apify respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const items = (await res.json()) as Record<string, unknown>[];
  return items
    .filter((it) => it && (it.shortCode || it.id) && !it.error)
    .map((it) => ({
      id: String(it.shortCode ?? it.id),
      handle: String(it.ownerUsername ?? '').toLowerCase(),
      url: (it.url as string) ?? null,
      caption: typeof it.caption === 'string' ? clip(it.caption, 2200) : null,
      type: (it.type as string) ?? null,
      posted_at: (it.timestamp as string) ?? null,
      likes: num(it.likesCount),
      comments: num(it.commentsCount),
      views: num(it.videoPlayCount ?? it.videoViewCount),
    }));
}

/** Trae lo nuevo de todas las cuentas activas y lo guarda. */
export async function syncRadar(days = 8) {
  const sb = supabaseAdmin();
  const { data: last } = await sb.from('radar_posts').select('fetched_at').order('fetched_at', { ascending: false }).limit(1).maybeSingle();
  if (last && Date.now() - new Date(last.fetched_at).getTime() < 6 * 3600_000) return { posts: 0, reused: true };
  const { data: accounts } = await sb.from('radar_accounts').select('*').eq('active', true);
  const list = (accounts ?? []) as RadarAccount[];
  if (!list.length) return { posts: 0 };
  // De a tandas en paralelo, para no pasar el tiempo máximo
  const batches: string[][] = [];
  for (let i = 0; i < list.length; i += 6) batches.push(list.slice(i, i + 6).map((a) => a.handle));
  const results = await Promise.allSettled(batches.map((b) => fetchFromApify(b, days)));
  const posts = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
  if (!posts.length && failed) throw failed.reason;
  if (posts.length) await sb.from('radar_posts').upsert(posts.map((p) => ({ ...p, fetched_at: new Date().toISOString() })));
  return { posts: posts.length };
}

const fmt = (p: RadarPost) => {
  const date = p.posted_at ? new Date(p.posted_at).toISOString().slice(0, 10) : '';
  const stats = [p.views != null ? `${p.views} vistas` : '', p.likes != null ? `${p.likes} likes` : '', p.comments != null ? `${p.comments} comentarios` : ''].filter(Boolean).join(' · ');
  return `- [${date}] ${p.type ?? ''} · ${stats} · ${p.url ?? ''}\n  ${clip((p.caption ?? '').replace(/\s+/g, ' '), 500)}`;
};

/** Escribe el reporte semanal con la IA y lo guarda como documento interno. */
export async function writeRadarReport(days = 8) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Falta conectar la cuenta de Anthropic de Seres Magnéticos (ANTHROPIC_API_KEY en Vercel).');
  const sb = supabaseAdmin();
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const [{ data: accounts }, { data: posts }, { data: agency }] = await Promise.all([
    sb.from('radar_accounts').select('*').eq('active', true),
    sb.from('radar_posts').select('*').gte('posted_at', since).order('posted_at', { ascending: false }),
    sb.from('organizations').select('id').eq('kind', 'agency').limit(1).maybeSingle(),
  ]);
  if (!agency) throw new Error('No encontré la cuenta principal.');
  const acc = (accounts ?? []) as RadarAccount[];
  const all = (posts ?? []) as RadarPost[];
  const block = (kind: RadarAccount['kind']) => acc.filter((a) => a.kind === kind).map((a) => {
    const mine = all.filter((p) => p.handle === a.handle);
    return `### ${a.name ?? a.handle} (@${a.handle}) · ${mine.length} publicaciones\n${mine.map(fmt).join('\n') || '- (sin publicaciones en el período)'}`;
  }).join('\n\n');

  const { VAL_BRAIN } = await import('./val-brain');
  const anthropic = new Anthropic({ apiKey: key });
  const stream = anthropic.messages.stream({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 20000,
    system: [
      { type: 'text', text: VAL_BRAIN, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Eres la Cofundadora de Val y escribes su Radar semanal. Es un documento interno para Val y su equipo, en español neutro, en Markdown, claro y accionable. Usa solo los datos que te paso: no inventes métricas. Si una cuenta no tiene datos, dilo en una línea.' },
    ],
    messages: [{
      role: 'user',
      content: wellFormed(`Período: últimos ${days} días.\n\n## Referentes\n${block('referente')}\n\n## Fundadoras de MAGNA\n${block('fundadora')}\n\nEscribe el Radar con estas secciones:\n1. **Lo más importante de la semana** (3 líneas).\n2. **Referentes:** las 5 publicaciones que mejor funcionaron (con enlace y por qué funcionaron: hook, formato, intención) y los patrones que se repiten.\n3. **Ideas para Val:** 5 ideas adaptadas a su voz y su framework (título, formato, intención, hook en su voz). Toma el principio, nunca copies frases.\n4. **Fundadoras:** una línea por fundadora: cuánto publicó, qué le funcionó y qué acompañamiento le vendría bien (para Val, interno). Marca primero a las que más necesitan apoyo.\n5. **Para la Cofundadora:** 3 aprendizajes cortos para tener en cuenta en las próximas propuestas.`),
    }],
  });
  let body = '';
  for await (const ev of stream) {
    if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') body += ev.delta.text;
  }
  body = body.trim();
  const res = await stream.finalMessage().catch(() => null);
  if (!body) throw new Error(`La IA no devolvió el reporte (${res?.stop_reason ?? 'sin respuesta'}; bloques: ${res?.content.map((c) => c.type).join(',') ?? '-'}). Vuelve a intentarlo.`);
  const title = `Radar · semana del ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  await sb.from('documents').insert({ org_id: agency.id, kind: 'reporte', title, body_md: body, visible_to_client: false });
  return { title };
}
