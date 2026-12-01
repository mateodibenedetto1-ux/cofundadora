import { notFound } from 'next/navigation';
import { getAgency, requireStaff } from '@/lib/data';
import { VisionariaStudio } from '@/components/VisionariaStudio';
import { supabaseServer } from '@/lib/supabase/server';
import { renderMarkdown } from '@/lib/md';

export const metadata = { title: 'Crear contenido' };
export const dynamic = 'force-dynamic';

/** Crear contenido para la cuenta de Val: propuestas de la semana, reels, historias, carruseles, newsletter, objeciones e ideas de referentes. */
export default async function Crear() {
  const [, agency] = await Promise.all([requireStaff(), getAgency()]);
  if (!agency) notFound();
  const sb = await supabaseServer();
  const { data: saved } = await sb.from('documents').select('id, title, body_md, created_at').eq('org_id', agency.id).eq('kind', 'nota').not('title', 'like', 'Radar%').order('created_at', { ascending: false }).limit(12);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Crear contenido</h1>
          <p>Con tu voz, el Framework de Contenido Magnífico y lo que ya sabemos que funciona en tu cuenta.</p>
        </div>
      </div>
      {!process.env.ANTHROPIC_API_KEY && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <b>Falta conectar la cuenta de Anthropic</b>
          <p className="muted small" style={{ marginTop: 6 }}>Agrega <code>ANTHROPIC_API_KEY</code> en Vercel y vuelve a publicar.</p>
        </div>
      )}
      <VisionariaStudio slug={agency.slug} orgId={agency.id} mode="val" />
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
