import Link from 'next/link';
import { getAllMilestones, getAllOpenActions, getViewer, listClients } from '@/lib/data';
import { journeySummaries } from '@/lib/journey-view';
import { STATUS_LABEL } from '@/lib/format';
import { Cells } from '@/components/Cells';
import { Icon } from '@/components/Icon';
import { supabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Home' };

export default async function PanelHome() {
  const [v, clients, open, milestones] = await Promise.all([getViewer(), listClients(), getAllOpenActions(), getAllMilestones()]);
  const sb = await supabaseServer();
  const [journeys, { data: radar }] = await Promise.all([
    journeySummaries(clients.map((c) => c.id)),
    sb.from('documents').select('title, body_md').like('title', 'Radar%').neq('body_md', '').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const radarLine = radar ? String(radar.body_md).replace(/[#*_>`-]/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(1, 3).join(' ').slice(0, 220) : '';
  void milestones;
  const active = clients.filter((c) => c.status === 'activo' || c.status === 'onboarding');
  const onboarding = clients.filter((c) => c.status === 'onboarding');
  const teamOwned = open.filter((a) => a.owner === 'fractal');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hola, {v?.name.split(' ')[0]}</h1>
          <p>Tu centro de Seres Magnéticos: tu Cofundadora, tu contenido, tu radar y tus fundadoras.</p>
        </div>
      </div>

      <div className="pro-cards">
        <Link href="/panel/cofundadora" className="panel pro-card">
          <Icon name="spark" />
          <b>Tu Cofundadora</b>
          <span className="muted small">Pregúntale qué publicar, cómo responder una objeción o cómo acompañar a una fundadora.</span>
        </Link>
        <Link href="/panel/crear" className="panel pro-card">
          <Icon name="pen" />
          <b>Crear contenido</b>
          <span className="muted small">Propuestas de la semana, reels, historias, carruseles y newsletters con tu voz.</span>
        </Link>
        <Link href="/panel/radar" className="panel pro-card">
          <Icon name="eye" />
          <b>{radar ? radar.title : 'Radar'}</b>
          <span className="muted small">{radarLine || 'Qué publican tus referentes y cómo vienen tus fundadoras, cada domingo.'}</span>
        </Link>
      </div>

      <div className="kpis">
        <div className="panel kpi"><b>{active.length}</b><span>fundadoras activas</span></div>
        <div className="panel kpi"><b>{onboarding.length}</b><span>en onboarding</span></div>
        <div className="panel kpi"><b>{open.length - teamOwned.length}</b><span>accionables abiertos de ellas</span></div>
        <div className="panel kpi"><b>{teamOwned.length}</b><span>pendientes del equipo</span></div>
      </div>

      <div className="two">
        <section>
          <h2 className="section-title">Fundadoras</h2>
          <ul className="list panel">
            {active.map((c) => (
              <li key={c.id}>
                <Link href={`/panel/clientes/${c.slug}`} className="list-row">
                  <div className="grow">
                    <div style={{ fontWeight: 500 }}>{c.name}</div>
                    {(() => {
                      const r = journeys.get(c.id);
                      return r ? (
                        <div className="small" style={{ color: 'var(--ink-2)', marginTop: 2 }}>
                          Fase {r.index} de {r.total} · {r.title}
                        </div>
                      ) : null;
                    })()}
                    <div className="muted small">{c.next_step ?? 'Sin próximo paso definido'}</div>
                  </div>
                  <div className="stack" style={{ alignItems: 'flex-end', gap: 6, maxWidth: 210 }}>
                    <Cells done={c.total - c.pending} total={c.total} />
                    <span className="muted small">{c.pending ? `${c.pending} pendientes` : 'Al día'}</span>
                  </div>
                </Link>
              </li>
            ))}
            {!active.length && <li className="empty">Todavía no hay fundadoras. Crea la primera desde Fundadoras.</li>}
          </ul>
        </section>
        <section>
          <h2 className="section-title">Estado del programa</h2>
          <div className="panel panel-pad stack" style={{ gap: 8 }}>
            {Object.entries(STATUS_LABEL).map(([k, label]) => (
              <div key={k} className="row between small">
                <span>{label}</span>
                <span className="muted">{clients.filter((c) => c.status === k).length}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
