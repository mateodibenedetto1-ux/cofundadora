import { NextResponse } from 'next/server';
import { getViewer } from '@/lib/data';
import { writeAccountReport } from '@/lib/account-report';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Botón "Generar informe de la semana" del Centro de reportes. */
export async function POST() {
  const v = await getViewer();
  if (!v?.isStaff) return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  try { return NextResponse.json({ ok: true, ...(await writeAccountReport()) }); }
  catch (e) { return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 }); }
}
