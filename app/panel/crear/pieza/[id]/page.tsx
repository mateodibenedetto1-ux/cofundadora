import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/data';
import { pieza } from '@/lib/notion-content';
import { PropuestaCard } from '@/components/hub/PropuestaCard';
import { Teleprompter } from '@/components/hub/Teleprompter';
import { MoverEstado } from '@/components/hub/MoverEstado';

export const metadata = { title: 'Pieza' };
export const dynamic = 'force-dynamic';

const fecha = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

export default async function PiezaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const data = await pieza(id);
  if (!data) notFound();
  const { pieza: p, guion } = data;
  const pendiente = p.propuesta === 'Propuesta' || p.propuesta === 'Ajustar';
  const atras = pendiente ? 'propuestas' : 'produccion';

  return (
    <div style={{ maxWidth: 760 }}>
      <Link href={`/panel/crear?t=${atras}`} className="muted small">← {pendiente ? 'Propuestas' : 'Producción'}</Link>
      {pendiente ? (
        <div style={{ marginTop: 16 }}><PropuestaCard p={p} detalle /></div>
      ) : (
        <div style={{ marginTop: 16 }}>
          <div className="ch-meta">
            {p.formato && <span className="ch-tag">{p.formato}</span>}
            {p.intencion && <span className={`ch-tag ${p.intencion}`}>{p.intencion}</span>}
            {p.estado && <span className="ch-tag estado">{p.estado}</span>}
          </div>
          <h1 className="serif" style={{ fontSize: 36, margin: '12px 0 6px' }}>{p.titulo}</h1>
          {p.publicacion && <p className="muted">Se publica el {fecha(p.publicacion)}.</p>}
          {p.hook && <p className="ch-hook" style={{ marginTop: 12 }}>“{p.hook}”</p>}
          {p.angulo && <p className="ch-angulo">{p.angulo}</p>}
          {p.propuesta === 'Aprobada' && (
            <div className="row" style={{ gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
              <Teleprompter titulo={p.titulo} bloques={guion} />
              <MoverEstado id={p.id} estado={p.estado} />
            </div>
          )}
        </div>
      )}
      <section className="panel panel-pad" style={{ marginTop: 24 }}>
        <h3 style={{ marginBottom: 8 }}>Guion</h3>
        {guion.length ? (
          <div className="ch-guion">
            {guion.map((b, i) => {
              if (b.tipo.startsWith('heading')) return <h4 key={i}>{b.texto}</h4>;
              if (b.tipo === 'divider') return <hr key={i} />;
              if (b.tipo.includes('list_item') || b.tipo === 'to_do') return <li key={i}>{b.texto}</li>;
              return <p key={i}>{b.texto}</p>;
            })}
          </div>
        ) : (
          <p className="muted small">{pendiente ? 'El guion completo se escribe cuando apruebas la propuesta.' : 'El guion se está escribiendo. Aparece aquí en cuanto esté listo.'}</p>
        )}
      </section>
      {p.comentario && (
        <section className="panel panel-pad" style={{ marginTop: 16 }}>
          <h3 style={{ marginBottom: 6 }}>Tu última nota</h3>
          <p className="ch-nota">{p.comentario}</p>
        </section>
      )}
      <p className="small" style={{ marginTop: 16 }}><a href={p.url} target="_blank" rel="noreferrer" className="muted">Abrir en Notion ↗</a></p>
    </div>
  );
}
