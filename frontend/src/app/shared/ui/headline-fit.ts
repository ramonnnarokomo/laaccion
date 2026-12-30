/**
 * Anchos de carácter (en em) de Ibarra Real Nova en el grosor de los titulares (--peso-titular, 1000). Sirven para estimar
 * cuánto ocupa la palabra más larga de un titular y bajar el tamaño de letra lo justo para que
 * quepa en su columna, ya en el HTML del servidor (sin saltos al cargar).
 */
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const UPPER_EM = [
  0.775, 0.735, 0.743, 0.765, 0.655, 0.65, 0.785, 0.916, 0.4, 0.473, 0.739, 0.698, 1.023, 0.806, 0.788, 0.646, 0.794,
  0.81, 0.599, 0.714, 0.738, 0.8, 1.155, 0.809, 0.786, 0.663,
];
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const LOWER_EM = [
  0.504, 0.572, 0.46, 0.576, 0.467, 0.392, 0.565, 0.606, 0.299, 0.278, 0.636, 0.289, 0.869, 0.607, 0.494, 0.575,
  0.574, 0.515, 0.459, 0.388, 0.624, 0.573, 0.806, 0.535, 0.58, 0.445,
];
const OTHER_EM: Record<string, number> = {
  '“': 0.561, '”': 0.561, '"': 0.566, "'": 0.305, '‘': 0.305, '’': 0.305, '«': 0.397, '»': 0.397, '?': 0.394, '¿': 0.394,
  '!': 0.284, '¡': 0.284, '.': 0.305, ',': 0.305, ':': 0.305, ';': 0.305, '-': 0.305, '–': 0.61, '—': 1.22,
  '(': 0.297, ')': 0.297, '%': 0.714, '/': 0.444,
};
/** Un poco de margen, por si el navegador tiene que tirar de la letra de respaldo. */
const SAFETY = 1.05;
/** Los titulares llevan las letras juntas (--letras-titular); las mayúsculas, menos: se cuenta lo mínimo. */
const LETTER_SPACING = 0.007;
/** El espacio, ya con --palabras-titular y --letras-titular descontados. */
const SPACE_EM = 0.24;

function charEm(ch: string): number {
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '') || ch;
  const upper = UPPER.indexOf(base);
  if (upper >= 0) return UPPER_EM[upper];
  const lower = LOWER.indexOf(base);
  if (lower >= 0) return LOWER_EM[lower];
  if (/[0-9]/.test(base)) return 0.63;
  return OTHER_EM[ch] ?? 0.6;
}

function wordEm(word: string): number {
  let em = 0;
  for (const ch of word) em += charEm(ch) * SAFETY - LETTER_SPACING;
  return em;
}

/**
 * Ancho estimado, en em, de la palabra más larga del titular. En el CSS:
 * font-size: min(<tamaño normal>, calc(100cqi / var(--word-em)))
 */
export function longestWordEm(title: string): number {
  const max = Math.max(0, ...title.split(/\s+/).map(wordEm));
  return Math.ceil(max * 100) / 100;
}

/** Líneas que ocupa el titular en una columna de ese ancho, en em del tamaño normal. */
export function headlineLines(title: string, columnEm: number): number {
  const column = columnEm / headlineScale(title);
  let lines = 1;
  let used = 0;
  for (const word of title.trim().split(/\s+/)) {
    const em = wordEm(word);
    if (used && used + SPACE_EM + em > column) {
      lines++;
      used = em;
    } else {
      used += (used ? SPACE_EM : 0) + em;
    }
  }
  return lines;
}

/**
 * Un titular escrito entero en mayúsculas ocupa y pesa mucho más que uno normal, y parecería el más importante
 * de la página: se pinta algo más pequeño. En el CSS: font-size: calc(<tamaño normal> * var(--escala)).
 */
export function headlineScale(title: string): number {
  const letters = title.replace(/[^\p{L}]/gu, '');
  return letters.length > 6 && letters === letters.toUpperCase() ? 0.82 : 1;
}
