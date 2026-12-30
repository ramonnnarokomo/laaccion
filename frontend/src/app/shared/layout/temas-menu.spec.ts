import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TemasMenu } from './temas-menu';

describe('temas del menú', () => {
  async function monta(responde: (http: HttpTestingController) => void) {
    TestBed.configureTestingModule({ imports: [TemasMenu], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(TemasMenu);
    responde(TestBed.inject(HttpTestingController));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('cada tema lleva a su página', async () => {
    const host = await monta((http) =>
      http.expectOne('/api/v1/tags/trending?size=8').flush([{ name: 'separación de poderes', slug: 'separacion-de-poderes' }]),
    );
    const enlace = host.querySelector('a')!;
    expect(enlace.textContent).toBe('separación de poderes');
    expect(enlace.getAttribute('href')).toBe('/etiqueta/separacion-de-poderes');
  });

  it('si no hay temas o la API falla, no ocupa sitio', async () => {
    const host = await monta((http) => http.expectOne('/api/v1/tags/trending?size=8').flush(null, { status: 404, statusText: 'No' }));
    expect(host.querySelector('section')).toBeNull();
  });
});
