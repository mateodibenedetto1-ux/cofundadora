import { NextResponse } from 'next/server';
import { syncRadar, writeRadarReport } from '@/lib/radar';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Radar semanal automático (Vercel Cron, domingos): trae lo nuevo y escribe el reporte. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  const fromVercel = (req.headers.get('user-agent') ?? '').startsWith('vercel-cron');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercel) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  try {
    const synced = await syncRadar();
    const report = await writeRadarReport();
    return NextResponse.json({ ok: true, ...synced, ...report });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
