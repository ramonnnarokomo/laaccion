/**
 * Anchos de carácter (en em) de Ibarra Real Nova en negrita, la letra de los titulares. Sirven para estimar
 * cuánto ocupa la palabra más larga de un titular y bajar el tamaño de letra lo justo para que
 * quepa en su columna, ya en el HTML del servidor (sin saltos al cargar).
 */
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const UPPER_EM = [
  0.769, 0.715, 0.739, 0.785, 0.67, 0.647, 0.796, 0.876, 0.41, 0.444, 0.769, 0.701, 0.992, 0.831, 0.796, 0.658, 0.799,
  0.792, 0.583, 0.704, 0.765, 0.78, 1.142, 0.797, 0.748, 0.666,
];
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const LOWER_EM = [
  0.485, 0.558, 0.453, 0.565, 0.458, 0.356, 0.528, 0.57, 0.28, 0.268, 0.579, 0.28, 0.829, 0.57, 0.501, 0.558, 0.558,
  0.432, 0.411, 0.358, 0.575, 0.522, 0.759, 0.512, 0.521, 0.425,
];
const OTHER_EM: Record<string, number> = {
  '“': 0.507, '”': 0.507, '"': 0.492, "'": 0.285, '‘': 0.285, '’': 0.285, '«': 0.381, '»': 0.381, '?': 0.383, '¿': 0.383,
  '!': 0.249, '¡': 0.249, '.': 0.285, ',': 0.285, ':': 0.285, ';': 0.285, '-': 0.285, '–': 0.57, '—': 1.14,
  '(': 0.299, ')': 0.299, '%': 0.671, '/': 0.446,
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
