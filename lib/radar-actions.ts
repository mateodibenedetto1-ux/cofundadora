'use server';

import { revalidatePath } from 'next/cache';
import { requireStaff } from './data';
import { supabaseServer } from './supabase/server';

/** Suma una cuenta al radar (pega el @ o el link de Instagram). */
export async function addRadarAccount(form: FormData) {
  await requireStaff();
  const raw = String(form.get('handle') ?? '').trim();
  const handle = raw.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#\s]/)[0].toLowerCase();
  if (!handle) return;
  const name = String(form.get('name') ?? '').trim() || null;
  const kind = form.get('kind') === 'fundadora' ? 'fundadora' : 'referente';
  const sb = await supabaseServer();
  await sb.from('radar_accounts').upsert({ handle, name, kind, active: true }, { onConflict: 'handle' });
  revalidatePath('/panel/radar');
}

/** Pausa o reactiva una cuenta (no se borra su historial). */
export async function toggleRadarAccount(id: string, active: boolean) {
  await requireStaff();
  const sb = await supabaseServer();
  await sb.from('radar_accounts').update({ active }).eq('id', id);
  revalidatePath('/panel/radar');
}
