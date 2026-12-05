import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAgency, requireStaff } from '@/lib/data';
import { supabaseServer } from '@/lib/supabase/server';
import { renderMarkdown } from '@/lib/md';
import { addRadarAccount, toggleRadarAccount } from '@/lib/radar-actions';
import { RadarRun } from '@/components/RadarRun';
import { SubmitButton } from '@/components/SubmitButton';
import type { RadarAccount } from '@/lib/radar';

export const metadata = { title: 'Radar' };
export const dynamic = 'force-dynamic';

/** Radar: qué publican las referentes de Val y cómo vienen las fundadoras. Reporte automático cada domingo. */
export default async function Radar({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const [, agency, sp] = await Promise.all([requireStaff(), getAgency(), searchParams]);
  if (!agency) notFound();
  const sb = await supabaseServer();
  const [{ data: accounts, error }, { data: reports }, { data: counts }] = await Promise.all([
    sb.from('radar_accounts').select('*').order('kind').order('name'),
    sb.from('documents').select('id, title, body_md, created_at').eq('org_id', agency.id).like('title', 'Radar%').neq('body_md', '').order('created_at', { ascending: false }).limit(12),
    sb.from('radar_posts').select('handle').gte('posted_at', new Date(Date.now() - 8 * 86400_000).toISOString()),
  ]);
  const list = (accounts ?? []) as RadarAccount[];
  const perHandle = new Map<string, number>();
  for (const c of counts ?? []) perHandle.set(c.handle, (perHandle.get(c.handle) ?? 0) + 1);
  const current = reports?.find((r) => r.id === sp.r) ?? reports?.[0];
  const missing = !process.env.APIFY_TOKEN ? 'Falta conectar Apify (APIFY_TOKEN en Vercel).' : !process.env.ANTHROPIC_API_KEY ? 'Falta conectar Anthropic (ANTHROPIC_API_KEY en Vercel).' : '';

  if (error) {
    return (
      <div className="panel panel-pad">
        <h1 className="serif">Radar</h1>
        <p className="muted">Falta crear las tablas del radar en Supabase (archivo <code>supabase/radar.sql</code>).</p>
      </div>
    );
  }

  const Group = ({ kind, title }: { kind: RadarAccount['kind']; title: string }) => (
    <section className="panel panel-pad">
      <h3 style={{ marginBottom: 10 }}>{title}</h3>
      <ul className="stack" style={{ gap: 6, listStyle: 'none', padding: 0 }}>
        {list.filter((a) => a.kind === kind).map((a) => (
          <li key={a.id} className="row between" style={{ gap: 8, opacity: a.active ? 1 : 0.5 }}>
            <a href={`https://www.instagram.com/${a.handle}/`} target="_blank" rel="noreferrer" className="small">
              <b>{a.name ?? a.handle}</b> <span className="muted">@{a.handle}</span>
            </a>
            <span className="row" style={{ gap: 8 }}>
              <span className="muted small">{perHandle.get(a.handle) ?? 0} esta semana</span>
              <form action={toggleRadarAccount.bind(null, a.id, !a.active)}>
                <button className="btn ghost sm">{a.active ? 'Pausar' : 'Activar'}</button>
              </form>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Radar</h1>
          <p>Qué publican tus referentes y cómo vienen tus fundadoras. Se actualiza solo cada domingo.</p>
        </div>
        <RadarRun disabled={!!missing} reason={missing} />
      </div>

      <div className="radar-grid">
        <div className="stack" style={{ gap: 16 }}>
          {current ? (
            <article className="panel panel-pad">
              <h2 className="serif" style={{ fontSize: 26, marginBottom: 4 }}>{current.title}</h2>
              <p className="muted small" style={{ marginBottom: 16 }}>Escrito por tu Cofundadora con lo que publicaron en los últimos 8 días.</p>
              <div className="ai-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(current.body_md) }} />
            </article>
          ) : (
            <div className="panel panel-pad">
              <b>Todavía no hay un radar</b>
              <p className="muted small" style={{ marginTop: 6 }}>Cuando estén conectados Apify y Anthropic, toca &quot;Actualizar radar ahora&quot; o espera al domingo.</p>
            </div>
          )}
          {reports && reports.length > 1 && (
            <section className="panel panel-pad">
              <h3 style={{ marginBottom: 8 }}>Radares anteriores</h3>
              <div className="row wrap" style={{ gap: 6 }}>
                {reports.map((r) => <Link key={r.id} href={`/panel/radar?r=${r.id}`} className={`chip ${r.id === current?.id ? 'on' : ''}`}>{r.title.replace('Radar · ', '')}</Link>)}
              </div>
            </section>
          )}
        </div>

        <aside className="stack" style={{ gap: 16 }}>
          <Group kind="referente" title="Referentes" />
          <Group kind="fundadora" title="Fundadoras de MAGNA" />
          <section className="panel panel-pad">
            <h3 style={{ marginBottom: 10 }}>Sumar una cuenta</h3>
            <form action={addRadarAccount} className="stack" style={{ gap: 8 }}>
              <input className="input" name="handle" placeholder="@usuario o link de Instagram" required />
              <input className="input" name="name" placeholder="Nombre (opcional)" />
              <select className="select" name="kind" defaultValue="referente">
                <option value="referente">Referente</option>
                <option value="fundadora">Fundadora de MAGNA</option>
              </select>
              <SubmitButton className="btn" pendingLabel="Sumando…">Sumar</SubmitButton>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
