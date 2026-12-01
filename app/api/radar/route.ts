import { NextResponse } from 'next/server';
import { getViewer } from '@/lib/data';
import { syncRadar, writeRadarReport } from '@/lib/radar';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * Radar semanal: trae lo nuevo de referentes y fundadoras (Apify) y escribe el reporte con la IA.
 * Botón "Actualizar ahora" del panel (el automático de los domingos está en /api/cron/radar).
 */
async function run() {
  const synced = await syncRadar();
  const report = await writeRadarReport();
  return { ...synced, ...report };
}

export async function POST() {
  const v = await getViewer();
  if (!v?.isStaff) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  try { return NextResponse.json({ ok: true, ...(await run()) }); }
  catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 }); }
}
