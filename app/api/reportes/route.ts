import { NextResponse } from 'next/server';
import { getViewer } from '@/lib/data';
import { writeAccountReport } from '@/lib/account-report';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Botón "Generar informe de la semana" del Centro de reportes. */
export async function POST(req: Request) {
  const v = await getViewer();
  if (!v?.isStaff) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  const body = await req.json().catch(() => null);
  try { return NextResponse.json({ ok: true, ...(await writeAccountReport(7, body?.manual)) }); }
  catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 }); }
}
