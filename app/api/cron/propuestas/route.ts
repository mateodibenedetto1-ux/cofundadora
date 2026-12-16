import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { propuestasAutomaticas } from '@/lib/semana';
import { NOTION_TAG } from '@/lib/notion-content';
import { getViewer } from '@/lib/data';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Propuestas de la semana automáticas (Vercel Cron, domingo a la noche hora Argentina). Si ya hay propuestas para esa semana, no duplica. */
async function run(semana?: string) {
  try {
    const r = await propuestasAutomaticas(semana);
    revalidateTag(NOTION_TAG);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  const fromVercel = (req.headers.get('user-agent') ?? '').startsWith('vercel-cron');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercel) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  return run();
}

/** Mismo proceso a mano, desde el panel (solo el equipo). */
export async function POST(req: Request) {
  const v = await getViewer();
  if (!v?.isStaff) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const semana = typeof body?.semana === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.semana) ? body.semana : undefined;
  return run(semana);
}
