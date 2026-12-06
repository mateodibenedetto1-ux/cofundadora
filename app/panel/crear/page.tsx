import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAgency, requireStaff } from '@/lib/data';
import { VisionariaStudio } from '@/components/VisionariaStudio';
import { supabaseServer } from '@/lib/supabase/server';
import { renderMarkdown } from '@/lib/md';
import { enProduccion, ideasRecientes, isDemo, propuestasPendientes, type Pieza } from '@/lib/notion-content';
import { PropuestaCard } from '@/components/hub/PropuestaCard';
import { IdeaForm } from '@/components/hub/IdeaForm';

export const metadata = { title: 'Contenido' };
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const TABS = [
  { k: 'propuestas', label: 'Propuestas' },
  { k: 'produccion', label: 'Producción' },
  { k: 'ideas', label: 'Ideas' },
  { k: 'crear', label: 'Crear' },
] as const;

const ORDEN = ['Reel', 'Historias', 'Carrusel', 'Email'];
const NOMBRE: Record<string, string> = { Reel: 'Reels', Historias: 'Historias', Carrusel: 'Carruseles', Email: 'Newsletters' };
const COLUMNAS: { titulo: string; estados: string[]; tuya?: boolean; vacio: string }[] = [
  { titulo: 'En guion', estados: ['Guionar'], vacio: 'Lo que apruebes aparece aquí mientras se escribe el guion.' },
  { titulo: 'Para grabar', estados: ['Grabar'], tuya: true, vacio: 'Nada para grabar.' },
  { titulo: 'En edición', estados: ['Material Listo', 'Edición', 'Edición Personal', 'Diseño'], vacio: 'Nada en edición.' },
  { titulo: 'Para revisar', estados: ['Revisión', 'Corregir'], tuya: true, vacio: 'Nada para revisar.' },
  { titulo: 'Listo', estados: ['Aprobado'], vacio: 'Nada listo todavía.' },
];
const dia = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' });
const cuando = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Contenido: el sistema de contenido de Val (Propuestas, Producción, Ideas) en vivo desde Notion, más los generadores. */
export default async function Contenido({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [, agency, sp] = await Promise.all([requireStaff(), getAgency(), searchParams]);
  if (!agency) notFound();
  const tab = TABS.find((t) => t.k === sp.t)?.k ?? 'propuestas';

  let error = '';
  const safe = async <T,>(f: () => Promise<T>, empty: T) => { try { return await f(); } catch (e) { error = e instanceof Error ? e.message : String(e); return empty; } };
  const [propuestas, produccion] = await Promise.all([safe(propuestasPendientes, [] as Pieza[]), safe(enProduccion, [] as Pieza[])]);
  const paraVal = produccion.filter((p) => ['Grabar', 'Revisión', 'Corregir'].includes(p.estado ?? '')).length;
  const counts: Record<string, number> = { propuestas: propuestas.length, produccion: produccion.length };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Contenido</h1>
          <p>{propuestas.length ? `${propuestas.length} propuesta${propuestas.length === 1 ? '' : 's'} por decidir` : 'Todo decidido'}{paraVal ? ` · ${paraVal} pieza${paraVal === 1 ? '' : 's'} te espera${paraVal === 1 ? '' : 'n'} en Producción` : ''}. En vivo desde Notion.</p>
        </div>
      </div>

      <div className="chips" style={{ marginBottom: 20 }}>
        {TABS.map((t) => (
          <Link key={t.k} href={`/panel/crear?t=${t.k}`} className={`chip ${t.k === tab ? 'on' : ''}`}>
            {t.label}{counts[t.k] ? <span> {counts[t.k]}</span> : null}
          </Link>
        ))}
      </div>

      {isDemo() && tab !== 'crear' && (
        <div className="panel panel-pad" style={{ marginBottom: 16 }}>
          <b>Falta conectar Notion</b>
          <p className="muted small" style={{ marginTop: 6 }}>Agrega <code>NOTION_CONTENT_TOKEN</code> en Vercel y vuelve a publicar. Mientras tanto ves datos de ejemplo.</p>
        </div>
      )}
      {error && tab !== 'crear' && <div className="panel panel-pad ch-error" style={{ marginBottom: 16 }}>Notion respondió: {error}</div>}

      {tab === 'propuestas' && <Propuestas piezas={propuestas} />}
      {tab === 'produccion' && <Produccion piezas={produccion} />}
      {tab === 'ideas' && <Ideas />}
      {tab === 'crear' && <Crear orgId={agency.id} slug={agency.slug} />}
    </>
  );
}

function Propuestas({ piezas }: { piezas: Pieza[] }) {
  if (!piezas.length) return <div className="panel empty">Todo decidido. Las próximas propuestas llegan el lunes.</div>;
  const grupos = new Map<string, Pieza[]>();
  for (const p of piezas) grupos.set(p.formato ?? 'Otros', [...(grupos.get(p.formato ?? 'Otros') ?? []), p]);
  const rango = (k: string) => (ORDEN.includes(k) ? ORDEN.indexOf(k) : 99);
  return (
    <div className="stack" style={{ gap: 28 }}>
      <p className="muted small">Aprueba lo que quieres que se produzca. Con “Ajustar”, la Cofundadora la reescribe y vuelve aquí.</p>
      {[...grupos.keys()].sort((a, b) => rango(a) - rango(b)).map((k) => (
        <section key={k}>
          <h2 className="serif" style={{ fontSize: 22, marginBottom: 12 }}>{NOMBRE[k] ?? k} <span className="muted">· {grupos.get(k)!.length}</span></h2>
          <div className="ch-grid">{grupos.get(k)!.map((p) => <PropuestaCard key={p.id} p={p} />)}</div>
        </section>
      ))}
    </div>
  );
}

function Produccion({ piezas }: { piezas: Pieza[] }) {
  return (
    <div className="ch-kanban">
      {COLUMNAS.map((c) => {
        const lista = piezas.filter((p) => c.estados.includes(p.estado ?? ''));
        return (
          <section key={c.titulo} className={`ch-kcol${c.tuya ? ' tuya' : ''}`}>
            <header><h3>{c.titulo}</h3><span className="muted">{lista.length}</span></header>
            {c.tuya && <p className="ch-tuya">Te toca a ti</p>}
            {lista.length ? lista.map((p) => (
              <Link key={p.id} href={`/panel/crear/pieza/${p.id}`} className="ch-kcard">
                <div className="ch-meta">
                  {p.formato && <span className="ch-tag">{p.formato}</span>}
                  {p.intencion && <span className={`ch-tag ${p.intencion}`}>{p.intencion}</span>}
                </div>
                <b>{p.titulo}</b>
                {p.hook && <p className="ch-khook">“{p.hook}”</p>}
                {p.publicacion && <small className="muted">Sale el {dia(p.publicacion)}</small>}
              </Link>
            )) : <p className="muted small">{c.vacio}</p>}
          </section>
        );
      })}
    </div>
  );
}

async function Ideas() {
  let ideas: Awaited<ReturnType<typeof ideasRecientes>> = [];
  try { ideas = await ideasRecientes(); } catch { /* el aviso de error ya se muestra arriba */ }
  return (
    <div className="stack" style={{ gap: 20, maxWidth: 720 }}>
      <IdeaForm />
      <section className="panel panel-pad">
        <h3 style={{ marginBottom: 8 }}>En la bandeja · {ideas.length}</h3>
        {ideas.length ? (
          <ul className="stack" style={{ gap: 0, listStyle: 'none', padding: 0 }}>
            {ideas.map((i) => (
              <li key={i.id} style={{ padding: '12px 0', borderTop: '1px solid var(--line)' }}>
                <div>{i.idea}</div>
                {i.detalle && <div className="muted small">{i.detalle}</div>}
                <small className="muted">{cuando(i.creada)} · {i.procesada ? 'Ya es material' : 'Nueva'}</small>
              </li>
            ))}
          </ul>
        ) : <p className="muted small">Todavía no hay ideas.</p>}
      </section>
    </div>
  );
}

async function Crear({ orgId, slug }: { orgId: string; slug: string }) {
  const sb = await supabaseServer();
  const { data: saved } = await sb.from('documents').select('id, title, body_md, created_at').eq('org_id', orgId).eq('kind', 'nota').not('title', 'like', 'Radar%').order('created_at', { ascending: false }).limit(12);
  return (
    <>
      {!process.env.ANTHROPIC_API_KEY && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <b>Falta conectar la cuenta de Anthropic</b>
          <p className="muted small" style={{ marginTop: 6 }}>Agrega <code>ANTHROPIC_API_KEY</code> en Vercel y vuelve a publicar.</p>
        </div>
      )}
      <VisionariaStudio slug={slug} orgId={orgId} mode="val" />
      {!!saved?.length && (
        <section style={{ marginTop: 32 }}>
          <h2 className="serif" style={{ fontSize: 24, marginBottom: 12 }}>Tus piezas guardadas</h2>
          <div className="stack" style={{ gap: 8 }}>
            {saved.map((d) => (
              <details key={d.id} className="panel panel-pad">
                <summary className="row between" style={{ cursor: 'pointer' }}>
                  <b>{d.title}</b>
                  <span className="muted small">{new Date(d.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span>
                </summary>
                <div className="ai-md" style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: renderMarkdown(d.body_md) }} />
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
