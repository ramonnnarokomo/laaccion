import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RatoLectura } from './rato-lectura';

const articulo = (slug: string, readingMinutes: number) => ({
  slug, title: `Título de ${slug}`, dek: null, summary: '', category: { name: 'La Acción', slug: 'la-accion' }, author: 'Alguien',
  imageUrl: null, imageAlt: null, imageWidth: null, imageHeight: null, readingMinutes, publishedAt: '2026-12-01T08:00:00Z', featured: false,
});

describe('¿Cuánto tiempo tienes?', () => {
  async function monta(url = '/', responde = true) {
    TestBed.configureTestingModule({
      imports: [RatoLectura],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])],
    });
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(RatoLectura);
    const peticion = TestBed.inject(HttpTestingController).expectOne((r) => r.url === '/api/v1/articles');
    if (responde) {
      const content = [articulo('largo', 11), articulo('corto-uno', 4), articulo('medio', 5), articulo('corto-dos', 2)];
      peticion.flush({ content, page: 0, size: 50, totalElements: 4, totalPages: 1 });
    } else {
      peticion.flush(null, { status: 503, statusText: 'No disponible' });
    }
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    return {
      pulsa: async (texto: string) => {
        [...host.querySelectorAll('button')].find((b) => b.textContent!.trim() === texto)!.click();
        await fixture.whenStable();
      },
      enlace: () => host.querySelector('.propuesta a')?.getAttribute('href') ?? null,
      texto: () => host.querySelector('.propuesta')!.textContent!.trim(),
      otro: () => !!host.querySelector('.otro'),
    };
  }

  it('no propone nada hasta que se elige un rato', async () => {
    expect((await monta()).texto()).toBe('');
  });

  it('propone uno que cabe en ese rato y va dando los demás', async () => {
    const m = await monta();
    await m.pulsa('4 min');
    expect(m.enlace()).toBe('/articulo/corto-uno');
    await m.pulsa('Proponme otro');
    expect(m.enlace()).toBe('/articulo/corto-dos');
    await m.pulsa('Proponme otro');
    expect(m.enlace()).toBe('/articulo/corto-uno');
    await m.pulsa('6 min');
    expect(m.enlace()).toBe('/articulo/medio');
    expect(m.otro()).toBe(false);
    await m.pulsa('Con calma');
    expect(m.enlace()).toBe('/articulo/largo');
  });

  it('no propone el artículo que ya está abierto', async () => {
    const m = await monta('/articulo/corto-uno');
    await m.pulsa('4 min');
    expect(m.enlace()).toBe('/articulo/corto-dos');
  });

  it('lo dice si no queda ninguno o si no se puede buscar', async () => {
    const m = await monta('/articulo/medio');
    await m.pulsa('6 min');
    expect(m.texto()).toContain('no tenemos ninguno');
    TestBed.resetTestingModule();
    const caido = await monta('/', false);
    await caido.pulsa('4 min');
    expect(caido.texto()).toContain('no podemos buscarlo');
  });
});
