import { listClients, requireStaff } from '@/lib/data';
import { FractalChat } from '@/components/FractalChat';

export const metadata = { title: 'Cofundadora' };
export const dynamic = 'force-dynamic';

/** La Cofundadora de Val: su cerebro, su voz, el radar y sus fundadoras. Usa la cuenta de Anthropic de Seres Magnéticos. */
export default async function ValCofundadora() {
  const [, clients] = await Promise.all([requireStaff(), listClients()]);
  const ready = !!process.env.ANTHROPIC_API_KEY;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tu Cofundadora</h1>
          <p>Piensa con tu voz, tu framework y tus ofertas. Conoce tu último radar y a cada fundadora de MAGNA.</p>
        </div>
      </div>
      {!ready && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <b>Falta un paso para activarla</b>
          <p className="muted small" style={{ marginTop: 6 }}>
            Conecta la cuenta de Anthropic de Seres Magnéticos: en Vercel, agrega la variable <code>ANTHROPIC_API_KEY</code> y vuelve a publicar. Desde ese momento funcionan la Cofundadora, Crear contenido y el Radar.
          </p>
        </div>
      )}
      <FractalChat
        mode="val"
        clients={clients.map((c) => ({ slug: c.slug, name: c.name }))}
        intro="Soy tu Cofundadora. Te propongo contenido con tu voz, te digo qué está funcionando en tus referentes y te ayudo a acompañar a cada fundadora. Elige arriba si quieres hablar de alguna en particular."
      />
    </>
  );
}
