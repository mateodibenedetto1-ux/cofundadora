import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { syncAllInstagram } from '@/lib/instagram';
import { dropboxConnected, syncDropbox } from '@/lib/kb';
import { writeAccountReport } from '@/lib/account-report';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * Sincronización diaria: métricas de Instagram y clases y guías nuevas de Dropbox; los viernes, informe semanal de la cuenta (Vercel Cron, ver vercel.json).
 * Protegida con CRON_SECRET si está configurado; si no, solo acepta el cron de Vercel.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  const fromVercel = (req.headers.get('user-agent') ?? '').startsWith('vercel-cron');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercel) {
    return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  }
  const sb = supabaseAdmin();
  const instagram = await syncAllInstagram(sb).catch((e) => ({ error: String(e) }));
  const dropbox = (await dropboxConnected()) ? await syncDropbox(200_000) : null;
  // Los viernes, después de traer las métricas, la Cofundadora escribe el informe de la semana
  const isFriday = new Date().getUTCDay() === 5;
  const report = isFriday ? await writeAccountReport().catch((e) => ({ error: String(e) })) : null;
  return NextResponse.json({ ok: true, instagram, dropbox, report });
}
