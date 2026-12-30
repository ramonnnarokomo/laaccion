/**
 * Anchos de carácter (en em) de Ibarra Real Nova en el grosor de los titulares (--peso-titular, 840). Sirven para estimar
 * cuánto ocupa la palabra más larga de un titular y bajar el tamaño de letra lo justo para que
 * quepa en su columna, ya en el HTML del servidor (sin saltos al cargar).
 */
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const UPPER_EM = [
  0.772, 0.724, 0.741, 0.776, 0.663, 0.648, 0.791, 0.895, 0.405, 0.457, 0.755, 0.7, 1.007, 0.819, 0.793, 0.652, 0.797,
  0.8, 0.591, 0.709, 0.752, 0.789, 1.148, 0.803, 0.765, 0.665,
];
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const LOWER_EM = [
  0.494, 0.564, 0.457, 0.57, 0.462, 0.373, 0.546, 0.587, 0.289, 0.273, 0.606, 0.284, 0.848, 0.588, 0.497, 0.566,
  0.566, 0.47, 0.433, 0.372, 0.598, 0.546, 0.781, 0.522, 0.548, 0.434,
];
const OTHER_EM: Record<string, number> = {
  '“': 0.532, '”': 0.532, '"': 0.526, "'": 0.294, '‘': 0.294, '’': 0.294, '«': 0.389, '»': 0.389, '?': 0.392, '¿': 0.392,
  '!': 0.265, '¡': 0.265, '.': 0.294, ',': 0.294, ':': 0.294, ';': 0.294, '-': 0.294, '–': 0.589, '—': 1.177,
  '(': 0.298, ')': 0.298, '%': 0.691, '/': 0.445,
};
/** Un poco de margen, por si el navegador tiene que tirar de la letra de respaldo. */
const SAFETY = 1.05;
/** Los titulares llevan letter-spacing negativo (-0.01em o algo más). */
const LETTER_SPACING = 0.01;

function charEm(ch: string): number {
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '') || ch;
  const upper = UPPER.indexOf(base);
  if (upper >= 0) return UPPER_EM[upper];
  const lower = LOWER.indexOf(base);
  if (lower >= 0) return LOWER_EM[lower];
  if (/[0-9]/.test(base)) return 0.6;
  return OTHER_EM[ch] ?? 0.6;
}

/**
 * Ancho estimado, en em, de la palabra más larga del titular. En el CSS:
 * font-size: min(<tamaño normal>, calc(100cqi / var(--word-em)))
 */
export function longestWordEm(title: string): number {
  let max = 0;
  for (const word of title.split(/\s+/)) {
    let em = 0;
    for (const ch of word) em += charEm(ch) * SAFETY - LETTER_SPACING;
    max = Math.max(max, em);
  }
  return Math.ceil(max * 100) / 100;
}

/**
 * Un titular escrito entero en mayúsculas ocupa y pesa mucho más que uno normal, y parecería el más importante
 * de la página: se pinta algo más pequeño. En el CSS: font-size: calc(<tamaño normal> * var(--escala)).
 */
export function headlineScale(title: string): number {
  const letters = title.replace(/[^\p{L}]/gu, '');
  return letters.length > 6 && letters === letters.toUpperCase() ? 0.82 : 1;
}
