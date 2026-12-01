import type { GenField, Generator } from './generators';

/** Generadores de la versión PRO: contenido para la cuenta de Val, con su voz y su framework. */
const INTENCION: GenField = { k: 'intencion', label: 'Intención', kind: 'select', options: ['Cautivar', 'Conectar', 'Convertir'] };
const PILAR: GenField = {
  k: 'pilar', label: 'Pilar', kind: 'select', optional: true,
  options: ['Mujer Magna', 'De Experta a Fundadora', 'Marcas que se Convierten en Movimientos', 'Riqueza Femenina', 'La Vida Magna'],
};
const IDEA: GenField = { k: 'tema', label: 'Idea, tema o lo que pasó (cuanto más concreto, mejor)', kind: 'textarea', placeholder: 'Ej.: una fundadora me escribió que vendió su primera oferta exponencial sin publicar más' };

export const VAL_GENERATORS: Generator[] = [
  {
    k: 'semana', label: 'Propuestas de la semana', title: 'Propuestas de la semana', about: 'Las 16 propuestas de la semana repartidas entre Cautivar, Conectar y Convertir.',
    fields: [
      { k: 'momento', label: 'Momento del negocio', kind: 'select', options: ['Semana normal (MAGNA abierta a aplicaciones)', 'Antes de una apertura', 'Durante una apertura o lanzamiento'] },
      { k: 'tema', label: 'Dirección de la semana o temas que quieres tocar', kind: 'textarea', optional: true, placeholder: 'Ej.: identidad de fundadora y la oferta exponencial; algo de familia y legado' },
    ],
    guide: 'Entrega las 16 propuestas: 6 reels, 4 sets de historias, 4 carruseles y 2 newsletters, con el reparto de intenciones del framework (si hay apertura, Convertir sube). Agrúpalas por formato. Cada una: título (la idea en una línea), formato del framework, intención, pilar, hook exacto en la voz de Val y ángulo y estructura en 2 a 4 líneas con la creencia de cierre y el CTA. No escribas guiones completos. Si hay un radar reciente, toma de ahí al menos 3 ideas y dilo.',
  },
  {
    k: 'reel', label: 'Reel', title: 'Guion de reel', about: 'Guion completo con hook de 3 segundos, tomas, texto en pantalla y caption.',
    fields: [INTENCION, IDEA, PILAR, { k: 'duracion', label: 'Duración', kind: 'select', optional: true, options: ['20 a 35 segundos', '30 a 60 segundos'] }],
    guide: 'Entrega 2 variantes del guion completo con la plantilla de reel (hook, pico, contexto con escena con cuerpo, moraleja, CTA y caption). Recomienda la mejor y di por qué en dos líneas.',
  },
  {
    k: 'historias', label: 'Historias', title: 'Set de historias', about: 'Secuencia de 4 a 5 historias con interacciones y CTA.',
    fields: [INTENCION, IDEA, { k: 'cta', label: 'Acción que buscas', kind: 'select', options: ['Respuestas y conversación', 'DMs con la palabra MAGNA', 'Clics a un enlace'] }],
    guide: 'Entrega el set historia por historia con la plantilla de historias: visual, texto o lo que dice, interacción y el CTA en la 3.ª o 4.ª, con una pregunta abierta al final.',
  },
  {
    k: 'carrusel', label: 'Carrusel', title: 'Carrusel', about: 'Diapositiva por diapositiva, con portada, moraleja, CTA y caption.',
    fields: [INTENCION, IDEA, PILAR],
    guide: 'Entrega 2 variantes con la plantilla de carrusel (7 a 10 diapositivas, portada aspiracional, máximo 30 palabras por diapositiva) y el caption. Recomienda la mejor.',
  },
  {
    k: 'newsletter', label: 'Newsletter', title: 'Newsletter', about: 'Correo completo con 3 asuntos para probar.',
    fields: [{ k: 'tipo', label: 'Tipo de correo', kind: 'select', options: ['Carta de Val', 'Lección', 'Caso', 'Objeción', 'Apertura o cierre'] }, IDEA],
    guide: 'Entrega el correo completo con la plantilla de newsletter: 3 asuntos de estilos distintos, preencabezado, cuerpo, firma y PD.',
  },
  {
    k: 'objecion', label: 'Responder una objeción', title: 'Respuesta a objeción', about: 'Para WhatsApp o un reel de "Lo Que Ella No Dice".',
    fields: [
      { k: 'tema', label: 'La objeción, como te la dijo', kind: 'textarea', placeholder: 'Ej.: "Me encanta pero ahora no es buen momento"' },
      { k: 'uso', label: '¿Para qué la necesitas?', kind: 'select', options: ['Responder por WhatsApp', 'Reel de Lo Que Ella No Dice', 'Las dos'] },
    ],
    guide: 'Para WhatsApp: una respuesta corta y cálida, en la voz de Val, que escucha primero y no presiona; si corresponde, presenta los tres planes con su total. Para reel: guion con la estructura de Lo Que Ella No Dice. Respeta las reglas de promesas.',
  },
  {
    k: 'referente', label: 'Adaptar una idea de una referente', title: 'Idea adaptada', about: 'Toma algo que funcionó en otra cuenta y lo lleva al universo de Val, sin copiar.',
    fields: [
      { k: 'tema', label: 'Qué publicó la referente (pega el texto o descríbelo)', kind: 'textarea' },
      { k: 'formato', label: 'Llevarlo a', kind: 'select', options: ['Reel', 'Carrusel', 'Historias'] },
    ],
    guide: 'Explica en 3 líneas por qué funcionó, qué principio se puede tomar y qué no conviene (por voz, por promesas o por el enemigo común). Después entrega la pieza adaptada al framework y a la voz de Val, con su propia escena y su creencia. Nunca copies frases de la referente.',
  },
];

export const valGenByKey = (k: string) => VAL_GENERATORS.find((g) => g.k === k);
