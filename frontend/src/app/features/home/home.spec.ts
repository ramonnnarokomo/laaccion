import { describe, expect, it } from 'vitest';
import { ArticleSummary } from '../../core/api/models';
import { repartePortada } from './home';

const articulo = (n: number, cambios: Partial<ArticleSummary> = {}): ArticleSummary => ({
  slug: `a${n}`, title: `Noticia ${n}`, dek: null, summary: 'S', category: { slug: 'la-accion', name: 'La Acción' },
  author: 'LA ACCIÓN', imageUrl: null, imageAlt: null, imageWidth: null, imageHeight: null, readingMinutes: 1,
  publishedAt: '2026-12-30T10:00:00Z', featured: false, ...cambios,
});
const lista = (n: number) => Array.from({ length: n }, (_, i) => articulo(i));
const slugs = (l: ArticleSummary[]) => l.map((a) => a.slug);

describe('reparto de la portada', () => {
  it('abre el destacado y, si no hay, el último publicado', () => {
    expect(repartePortada(lista(5)).lead?.slug).toBe('a0');
    const conDestacado = lista(5);
    conDestacado[3] = articulo(3, { featured: true });
    const p = repartePortada(conDestacado);
    expect(p.lead?.slug).toBe('a3');
    expect(p.side?.slug).toBe('a0');
    expect(repartePortada([]).lead).toBeNull();
  });

  it('los extras no se repiten en el resto de la portada, y ninguno de los 14 se pierde', () => {
    const p = repartePortada(lista(30));
    const portada = [p.lead!, p.side!, ...p.grid, ...p.more];
    expect(slugs(portada).sort()).toEqual(slugs(lista(14)).sort());
    expect(slugs(p.extras)).toEqual(['a14', 'a15', 'a16']);
    expect(repartePortada(lista(14)).extras).toEqual([]);
  });

  it('prefiere los que firma alguien y, entre ellos, los de la sección del que abre', () => {
    const todos = lista(20);
    todos[17] = articulo(17, { author: 'Alberto', category: { slug: 'la-monada', name: 'La Mónada' } });
    todos[19] = articulo(19, { author: 'Arturo' });
    expect(slugs(repartePortada(todos).extras)).toEqual(['a19', 'a17', 'a14']);
  });

  it('descarta los titulares que no caben en dos líneas', () => {
    const todos = lista(16);
    todos[14] = articulo(14, { title: 'La Diputación Permanente del Congreso disuelto vota este martes cinco decretos del Gobierno saliente' });
    expect(slugs(repartePortada(todos).extras)).toEqual(['a15']);
  });
});
