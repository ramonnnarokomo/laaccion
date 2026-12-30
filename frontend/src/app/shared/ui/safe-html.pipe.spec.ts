import { describe, expect, it } from 'vitest';
import { sinHuecoInicial } from './safe-html.pipe';

describe('principio del artículo', () => {
  it('no deja un hueco cuando se borró la primera línea', () => {
    expect(sinHuecoInicial('<p>&nbsp;</p>\n<p> </p><p>Hola</p><p></p><p>Fin</p>')).toBe('<p>Hola</p><p></p><p>Fin</p>');
    expect(sinHuecoInicial('<p><em></em><br></p><h2>Uno</h2>')).toBe('<h2>Uno</h2>');
  });

  it('no toca un texto que empieza bien', () => {
    expect(sinHuecoInicial('<p>Este <em>lunes</em>…</p><p></p>')).toBe('<p>Este <em>lunes</em>…</p><p></p>');
    expect(sinHuecoInicial('')).toBe('');
  });
});
