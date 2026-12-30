import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MenuLateral } from './menu-lateral';

describe('menú de las tres rayas', () => {
  async function monta() {
    TestBed.configureTestingModule({ imports: [MenuLateral], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])] });
    const fixture = TestBed.createComponent(MenuLateral);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const panel = host.querySelector('dialog')!;
    // El navegador de las pruebas no sabe abrir diálogos: se le enseña lo justo.
    panel.showModal = () => panel.setAttribute('open', '');
    panel.close = () => panel.removeAttribute('open');
    return { fixture, panel, boton: host.querySelector<HTMLButtonElement>('button[aria-haspopup=dialog]')! };
  }

  it('lleva a todas las secciones y a las páginas del periódico', async () => {
    const { panel } = await monta();
    const enlaces = [...panel.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const ruta of ['/seccion/la-accion', '/seccion/la-monada', '/seccion/la-asociacion', '/seccion/la-comunidad', '/encuestas', '/tablon', '/texto-fundacional', '/quienes-somos', '/aviso-legal', '/privacidad', '/cookies', 'https://www.instagram.com/la_accion_esp/', 'https://www.tiktok.com/@laaccion_esp', 'https://www.youtube.com/@laaccion_esp']) {
      expect(enlaces).toContain(ruta);
    }
  });

  it('no pide nada hasta que se abre', async () => {
    const { fixture, boton } = await monta();
    const http = TestBed.inject(HttpTestingController);
    http.verify();
    boton.click();
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/v1/articles');
    http.expectOne((r) => r.url === '/api/v1/tags/trending');
  });

  it('se abre con el botón y se cierra al pulsar fuera, en «Cerrar», en un enlace o al volver atrás', async () => {
    const { fixture, panel, boton } = await monta();
    const abre = () => {
      boton.click();
      expect(panel.hasAttribute('open')).toBe(true);
    };
    abre();
    panel.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(panel.hasAttribute('open')).toBe(false);
    abre();
    panel.querySelector('ul')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(panel.hasAttribute('open')).toBe(true);
    panel.querySelector<HTMLButtonElement>('button')!.click();
    expect(panel.hasAttribute('open')).toBe(false);
    abre();
    panel.querySelector<HTMLAnchorElement>('a[href="/tablon"]')!.click();
    expect(panel.hasAttribute('open')).toBe(false);
    abre();
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(panel.hasAttribute('open')).toBe(false);
    await fixture.whenStable();
  });
});
