import { describe, expect, it } from 'vitest';
import { pegaCifras } from './tipografia.pipe';

describe('tipografía de las cifras', () => {
  it('la cifra no se separa de su símbolo al cambiar de línea', () => {
    expect(pegaCifras('suben un 1,5 % y cuestan 20 €')).toBe('suben un 1,5\u00a0% y cuestan 20\u00a0€');
  });

  it('no toca el resto del texto ni los enlaces', () => {
    expect(pegaCifras('Las 52 provincias')).toBe('Las 52 provincias');
    expect(pegaCifras('<a href="https://ine.es/x?a=5%20b">INE</a>')).toBe('<a href="https://ine.es/x?a=5%20b">INE</a>');
  });
});
