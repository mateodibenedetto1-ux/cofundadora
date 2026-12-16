/** Saca mitades sueltas de emojis (surrogates sin pareja): rompen el JSON que se manda a la IA. */
export const wellFormed = (s: string) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');

/** Corta un texto sin partir un emoji al medio. */
export const clip = (s: string, n: number) => wellFormed(s.slice(0, n));
