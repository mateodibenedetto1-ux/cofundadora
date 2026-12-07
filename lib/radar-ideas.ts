/** Saca las "Ideas para Val" de un reporte de Radar para poder desarrollarlas en Crear. */
export type RadarIdea = { titulo: string; texto: string; gen: string; intencion?: string };

const clean = (s: string) => s.replace(/\*\*|__|`|#+\s*/g, '').replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim();

export function radarIdeas(md: string): RadarIdea[] {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => /ideas para val/i.test(l));
  if (start < 0) return [];
  const isSection = (l: string) => /^\s{0,3}(#{1,3}\s|\*\*\d+\.|\d+\.\s+\*\*)/.test(l);
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) if (isSection(lines[i]) && /fundadoras|para la cofundadora|referentes|lo más importante/i.test(lines[i])) { end = i; break; }
  const body = lines.slice(start + 1, end);
  // Cada idea empieza en una línea sin sangría que abre un ítem, un subtítulo o un título en negrita
  // Si las ideas tienen título (número, subtítulo o negrita), las viñetas son sus detalles; si no, cada viñeta es una idea
  const titled = /^(\d+[.)]\s|#{3,5}\s|\*\*)/;
  const opener = body.filter((l) => titled.test(l)).length >= 2 ? titled : /^(\d+[.)]\s|[-*•]\s|#{3,5}\s|\*\*)/;
  const chunks: string[][] = [];
  for (const l of body) {
    if (!l.trim()) continue;
    if (opener.test(l)) chunks.push([l]);
    else if (chunks.length) chunks.at(-1)!.push(l);
  }
  return chunks.slice(0, 8).map((c) => {
    const texto = c.join('\n').trim();
    const titulo = clean(c[0]).split(/\s[·|—–-]\s|:\s/)[0].slice(0, 120) || 'Idea';
    const gen = /carrusel/i.test(texto) ? 'carrusel' : /historia/i.test(texto) ? 'historias' : /newsletter|mail/i.test(texto) ? 'newsletter' : 'reel';
    const intencion = (texto.match(/\b(Cautivar|Conectar|Convertir)\b/) ?? [])[1];
    return { titulo, texto: texto.replace(/\*\*/g, '').slice(0, 1500), gen, intencion };
  }).filter((x) => x.texto.length > 20);
}
