import { aFoto, creditoDe, pieDe } from './commons';

const pagina = (cambios: Record<string, unknown> = {}, meta: Record<string, string> = {}) => ({
  title: 'File:Palacio de las Cortes.jpg',
  imageinfo: [
    {
      width: 4000,
      height: 3000,
      mime: 'image/jpeg',
      thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Palacio.jpg/330px-Palacio.jpg?utm_source=x',
      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Palacio_de_Espa%C3%B1a.jpg',
      extmetadata: Object.fromEntries(
        Object.entries({
          Artist: '<a href="//commons.wikimedia.org/wiki/User:Ana">Ana López</a>',
          LicenseShortName: 'CC BY-SA 4.0',
          DateTimeOriginal: '2026-10-03 12:45:07',
          ImageDescription: '<p>Fachada del Congreso de los Diputados, en Madrid. Tomada desde la plaza.</p>',
          Categories: 'Madrid',
          ...meta,
        }).map(([k, value]) => [k, { value }]),
      ),
      ...cambios,
    },
  ],
});

describe('fotos de Wikimedia Commons', () => {
  it('saca autor, licencia, fecha, enlace y la imagen grande', () => {
    const f = aFoto(pagina())!;
    expect(f.autor).toBe('Ana López');
    expect(f.fecha).toBe('2026-10-03');
    expect(f.ficha).toBe('https://commons.wikimedia.org/wiki/File:Palacio_de_España.jpg');
    expect(f.grande).toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Palacio.jpg/1920px-Palacio.jpg');
    expect(creditoDe(f)).toBe('Ana López, CC BY-SA 4.0 (recortada), Wikimedia Commons');
    expect(pieDe(f)).toBe('Fachada del Congreso de los Diputados, en Madrid.');
  });

  it('limpia el nombre del autor', () => {
    expect(aFoto(pagina({}, { Artist: 'Photograph by Mike Peel' }))!.autor).toBe('Mike Peel');
    expect(aFoto(pagina({}, { Artist: 'es:Usuario:Barcex (discusión · contribs.)' }))!.autor).toBe('Barcex');
    expect(aFoto(pagina({}, { Artist: 'Diario de Madrid' }))!.autor).toBe('Diario de Madrid');
    expect(aFoto(pagina({}, { Artist: 'De la Fuente' }))!.autor).toBe('De la Fuente');
  });

  it('no enseña lo que no se puede usar', () => {
    expect(aFoto(pagina({}, { LicenseShortName: 'CC BY-NC 4.0' }))).toBeNull();
    expect(aFoto(pagina({}, { LicenseShortName: 'Copyrighted free use' }))).toBeNull();
    expect(aFoto(pagina({}, { Artist: '' }))).toBeNull();
    expect(aFoto(pagina({}, { Categories: 'AI-generated images' }))).toBeNull();
    expect(aFoto(pagina({ width: 640 }))).toBeNull();
    expect(aFoto(pagina({ mime: 'image/svg+xml' }))).toBeNull();
  });

  it('no dice «recortada» si la foto ya venía en 3:2', () => {
    expect(creditoDe(aFoto(pagina({ height: 2667 }, { LicenseShortName: 'CC0' }))!)).toBe('Ana López, CC0, Wikimedia Commons');
  });

  it('corta los pies interminables sin partir palabras', () => {
    const pie = pieDe(aFoto(pagina({}, { ImageDescription: 'palabra '.repeat(80) }))!);
    expect(pie.length).toBeLessThanOrEqual(201);
    expect(pie.endsWith('palabra…')).toBe(true);
  });
});
