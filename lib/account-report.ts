import 'server-only';
import { clip, wellFormed } from './text';
import Anthropic from '@anthropic-ai/sdk';
import { supabaseAdmin } from './supabase/admin';

type Media = {
  id: string; caption: string | null; media_type: string | null; product_type: string | null; permalink: string | null; posted_at: string | null;
  views: number | null; reach: number | null; likes: number | null; comments: number | null; saved: number | null; shares: number | null;
  interactions: number | null; follows: number | null; profile_visits: number | null; avg_watch_ms: number | null;
};

const sum = (rows: Media[], k: keyof Media) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
const kind = (m: Media) => (m.product_type === 'REELS' ? 'Reel' : m.product_type === 'STORY' ? 'Historia' : m.media_type === 'CAROUSEL_ALBUM' ? 'Carrusel' : 'Post');
const pct = (a: number, b: number) => (b ? `${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%` : 's/d');
const fmtDay = (d: Date) => d.toLocaleDateString('es', { day: 'numeric', month: 'short' });

/**
 * Informe semanal de la cuenta de Instagram de Val: los números los calcula la app (no la IA)
 * y la Cofundadora escribe la lectura y las decisiones. Se guarda en el Centro de reportes.
 */
export type ManualWeek = {
  username: string; from: string; to: string; followers?: number | null; followersThen?: number | null;
  cur: Partial<Media>[]; prev: Partial<Media>[];
  account?: Record<string, string | number>; // totales de la cuenta tal como los da Meta (vistas, alcance, visitas, etc.)
  note?: string;
};

export async function writeAccountReport(days = 7, manual?: ManualWeek) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Falta conectar la cuenta de Anthropic (ANTHROPIC_API_KEY en Vercel).');
  const sb = supabaseAdmin();
  const { data: agency } = await sb.from('organizations').select('id').eq('kind', 'agency').limit(1).maybeSingle();
  if (!agency) throw new Error('No encontré la cuenta principal.');
  let acc: { username: string | null; followers?: number | null } | null = null;
  let cur: Media[]; let prev: Media[]; let followersNow: number | null; let followersThen: number | null;
  let now = new Date(); let from = new Date(now.getTime() - days * 86400_000);
  if (manual) {
    acc = { username: manual.username };
    now = new Date(manual.to); from = new Date(manual.from);
    cur = manual.cur as Media[]; prev = manual.prev as Media[];
    followersNow = manual.followers ?? null; followersThen = manual.followersThen ?? null;
  } else {
    // Si hay varias cuentas, la de Val (VAL_IG_USERNAME) va primero
    const { data: accs } = await sb.from('ig_accounts').select('ig_user_id, username, followers, last_sync_at').eq('org_id', agency.id).order('connected_at');
    const want = process.env.VAL_IG_USERNAME?.replace('@', '').toLowerCase();
    const a = (accs ?? []).find((x) => want && x.username?.toLowerCase() === want) ?? accs?.[0];
    if (!a) throw new Error('Todavía no hay una cuenta de Instagram conectada en Métricas.');
    acc = a;
    const prevFrom = new Date(now.getTime() - 2 * days * 86400_000);
    const [{ data: media }, { data: daily }] = await Promise.all([
      sb.from('ig_media').select('*').eq('org_id', agency.id).eq('ig_user_id', a.ig_user_id).gte('posted_at', prevFrom.toISOString()).order('posted_at', { ascending: false }),
      sb.from('ig_daily').select('day, followers').eq('org_id', agency.id).eq('ig_user_id', a.ig_user_id).gte('day', prevFrom.toISOString().slice(0, 10)).order('day'),
    ]);
    const all = ((media ?? []) as Media[]).filter((m) => m.product_type !== 'STORY');
    cur = all.filter((m) => m.posted_at && new Date(m.posted_at) >= from);
    prev = all.filter((m) => m.posted_at && new Date(m.posted_at) < from);
    const d = daily ?? [];
    followersNow = a.followers ?? d.at(-1)?.followers ?? null;
    followersThen = d.find((x) => x.day >= from.toISOString().slice(0, 10) && x.followers != null)?.followers ?? null;
  }

  const row = (label: string, k: keyof Media) => `| ${label} | ${sum(cur, k).toLocaleString('es')} | ${sum(prev, k).toLocaleString('es')} | ${pct(sum(cur, k), sum(prev, k))} |`;
  const numbers = [
    `| Métrica | Esta semana | Semana anterior | Cambio |`, `| --- | --- | --- | --- |`,
    `| Piezas publicadas | ${cur.length} | ${prev.length} | ${pct(cur.length, prev.length)} |`,
    row('Vistas', 'views'), row('Cuentas alcanzadas (suma por pieza)', 'reach'), row('Interacciones', 'interactions'),
    row('Comentarios', 'comments'), row('Guardados', 'saved'), row('Compartidos', 'shares'), row('Seguidores ganados por piezas', 'follows'),
    followersNow != null ? `| Seguidores totales | ${followersNow.toLocaleString('es')} | ${followersThen?.toLocaleString('es') ?? 's/d'} | ${followersThen ? pct(followersNow, followersThen) : 's/d'} |` : '',
  ].filter(Boolean).join('\n');
  const accountTable = manual?.account && Object.keys(manual.account).length
    ? `\n\n**Cuenta en la semana (Meta Business Suite)**\n\n| Métrica | Valor |\n| --- | --- |\n${Object.entries(manual.account).map(([k, v]) => `| ${k} | ${typeof v === 'number' ? v.toLocaleString('es') : v} |`).join('\n')}`
    : '';

  const pieces = [...cur].sort((x, y) => (y.views ?? 0) - (x.views ?? 0)).map((m) => `- ${m.posted_at?.slice(0, 10)} · ${kind(m)} · ${m.views ?? 0} vistas · ${m.reach ?? 0} alcance · ${m.comments ?? 0} coment. · ${m.saved ?? 0} guard. · ${m.shares ?? 0} compart. · ${m.follows ?? 0} seguidores${m.avg_watch_ms ? ` · ${(m.avg_watch_ms / 1000).toFixed(1)} s vistos en promedio` : ''} · ${m.permalink ?? ''}\n  ${clip((m.caption ?? '').replace(/\s+/g, ' '), 400)}`).join('\n') || '- (sin publicaciones esta semana)';

  const { VAL_BRAIN } = await import('./val-brain');
  const anthropic = new Anthropic({ apiKey: key });
  const stream = anthropic.messages.stream({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 20000,
    system: [
      { type: 'text', text: VAL_BRAIN, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Eres la Cofundadora de Val y escribes el informe semanal de su cuenta de Instagram (@' + (acc.username ?? '') + '). Documento interno, en español neutro, en Markdown, claro y accionable. Los números ya están calculados: úsalos tal cual, no inventes ni recalcules métricas. Compara contra "Lo que ya sabemos que funciona" del framework.' },
    ],
    messages: [{
      role: 'user',
      content: wellFormed(`Semana: ${fmtDay(from)} al ${fmtDay(now)}.\n\n## Números (calculados por la app)\n${numbers}${accountTable}${manual?.note ? `\n\nNota: ${manual.note}` : ''}\n\n## Piezas de la semana\n${pieces}\n\nEscribe el informe con estas secciones (no repitas la tabla, ya se muestra arriba):\n1. **La semana en 3 líneas.**\n2. **Lo que mejor funcionó:** las 3 piezas destacadas (enlace, qué la hizo funcionar: hook, formato, intención, pilar).\n3. **Lo que no funcionó y por qué** (2 o 3 piezas).\n4. **Qué confirma o cambia de lo que ya sabemos que funciona.**\n5. **Decisiones para la semana que viene:** 3 decisiones concretas para Val (qué repetir, qué dejar, qué probar).\n6. **Para la Cofundadora:** 2 aprendizajes para las próximas propuestas.`),
    }],
  });
  let body = '';
  for await (const ev of stream) {
    if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') body += ev.delta.text;
  }
  body = body.trim();
  if (!body) throw new Error('La IA no devolvió el informe. Vuelve a intentarlo.');
  const title = `Informe de la cuenta · semana del ${fmtDay(from)} al ${fmtDay(now)}`;
  const full = `${numbers}${accountTable}\n\n${body}`;
  await sb.from('documents').insert({ org_id: agency.id, kind: 'reporte', title, body_md: full, visible_to_client: false });
  return { title };
}
