import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAgency, requireStaff } from '@/lib/data';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { renderMarkdown } from '@/lib/md';
import { RadarRun } from '@/components/RadarRun';
import { radarIdeas } from '@/lib/radar-ideas';

export const metadata = { title: 'Reportes' };
export const dynamic = 'force-dynamic';

const TYPES = [
  { k: 'todos', label: 'Todos', match: '' },
  { k: 'cuenta', label: 'Informe de la cuenta', match: 'Informe de la cuenta' },
  { k: 'radar', label: 'Radar', match: 'Radar' },
];

/** Centro de reportes: el informe semanal de la cuenta de Val (viernes) y el radar de referentes y fundadoras (domingos). */
export default async function Reportes({ searchParams }: { searchParams: Promise<{ t?: string; r?: string }> }) {
  const [, agency, sp] = await Promise.all([requireStaff(), getAgency(), searchParams]);
  if (!agency) notFound();
  const type = TYPES.find((t) => t.k === sp.t) ?? TYPES[1];
  const sb = await supabaseServer();
  let q = sb.from('documents').select('id, title, body_md, created_at').eq('org_id', agency.id).eq('kind', 'reporte').neq('body_md', '').order('created_at', { ascending: false }).limit(60);
  if (type.match) q = q.like('title', `${type.match}%`);
  const [{ data: reports }, { data: acc }] = await Promise.all([q, supabaseAdmin().from('ig_accounts').select('username').eq('org_id', agency.id).limit(1).maybeSingle()]);
  const current = reports?.find((r) => r.id === sp.r) ?? reports?.[0];
  const missing = !process.env.ANTHROPIC_API_KEY ? 'Falta conectar Anthropic.' : !acc ? 'Primero conecta tu Instagram en Métricas.' : '';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reportes</h1>
          <p>Tu informe de la cuenta llega solo cada viernes y el radar cada domingo. Todos quedan guardados acá.</p>
        </div>
        <RadarRun endpoint="/api/reportes" label="Generar informe de la semana" busyLabel="Escribiendo el informe…" disabled={!!missing} reason={missing} />
      </div>

      <div className="row wrap" style={{ gap: 6, marginBottom: 16 }}>
        {TYPES.map((t) => <Link key={t.k} href={`/panel/reportes?t=${t.k}`} className={`chip ${t.k === type.k ? 'on' : ''}`}>{t.label}</Link>)}
      </div>

      <div className="radar-grid">
        {current ? (
          <article className="panel panel-pad">
            <h2 className="serif" style={{ fontSize: 26, marginBottom: 4 }}>{current.title}</h2>
            <p className="muted small" style={{ marginBottom: 16 }}>{new Date(current.created_at).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            {current.title.startsWith('Radar') && radarIdeas(current.body_md).length > 0 && (
              <div className="panel panel-pad" style={{ marginBottom: 18, background: 'var(--raised)' }}>
                <h3 style={{ marginBottom: 4 }}>Ideas para Val</h3>
                <p className="muted small" style={{ marginBottom: 10 }}>Elige una y se abre en Crear con la idea cargada, lista para desarrollar.</p>
                <div className="stack" style={{ gap: 6 }}>
                  {radarIdeas(current.body_md).map((idea, i) => (
                    <div key={i} className="row between" style={{ gap: 10, padding: '8px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                      <span className="small">{idea.titulo}</span>
                      <Link className="btn sm primary" href={`/panel/crear?t=crear&gen=${idea.gen}&tema=${encodeURIComponent(idea.texto)}${idea.intencion ? `&intencion=${idea.intencion}` : ''}`}>Desarrollar</Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="ai-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(current.body_md) }} />
          </article>
        ) : (
          <div className="panel panel-pad">
            <b>Todavía no hay reportes de este tipo</b>
            <p className="muted small" style={{ marginTop: 6 }}>El informe de la cuenta necesita tu Instagram conectado en Métricas. Después se genera solo cada viernes, o con el botón de arriba.</p>
          </div>
        )}
        <aside className="panel panel-pad">
          <h3 style={{ marginBottom: 10 }}>Todos los reportes</h3>
          <ul className="stack" style={{ gap: 4, listStyle: 'none', padding: 0 }}>
            {(reports ?? []).map((r) => (
              <li key={r.id}>
                <Link href={`/panel/reportes?t=${type.k}&r=${r.id}`} className={`report-link ${r.id === current?.id ? 'on' : ''}`}>
                  <span className="small">{r.title}</span>
                </Link>
              </li>
            ))}
            {!reports?.length && <li className="muted small">Sin reportes todavía.</li>}
          </ul>
        </aside>
      </div>
    </>
  );
}
