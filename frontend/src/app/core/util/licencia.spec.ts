import { separaCredito } from './licencia';

describe('crédito de una foto', () => {
  it('enlaza la licencia Creative Commons aunque solo esté escrita', () => {
    expect(separaCredito('Ana López, CC BY-SA 4.0 (recortada), Wikimedia Commons')).toEqual({
      autor: 'Ana López',
      licencia: 'CC BY-SA 4.0',
      licenciaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.es',
      resto: ' (recortada), Wikimedia Commons',
    });
    expect(separaCredito('Ana López (CC BY 3.0), Flickr')).toEqual({
      autor: 'Ana López',
      licencia: 'CC BY 3.0',
      licenciaUrl: 'https://creativecommons.org/licenses/by/3.0/deed.es',
      resto: ', Flickr',
    });
    expect(separaCredito('Ana López, CC BY-SA 3.0 ES').licenciaUrl).toBe('https://creativecommons.org/licenses/by-sa/3.0/es/deed.es');
    expect(separaCredito('Ana López, CC0, Wikimedia Commons').licenciaUrl).toBe('https://creativecommons.org/publicdomain/zero/1.0/deed.es');
  });

  it('deja tal cual lo que no lleva licencia', () => {
    for (const texto of ['Archivo Histórico del PCE', 'Accursio, dominio público', 'CC BY-SA 4.0']) {
      expect(separaCredito(texto)).toEqual({ autor: texto, licencia: '', licenciaUrl: null, resto: '' });
    }
    // Sin versión no se sabe a qué licencia enlazar: se escribe, pero no se inventa el enlace.
    expect(separaCredito('Ana López, CC BY-SA').licenciaUrl).toBeNull();
  });
});
