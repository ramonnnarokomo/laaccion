import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicLayout } from './public-layout';

describe('barra fija al bajar', () => {
  let mira: (seVeLaCabecera: boolean) => void;

  beforeEach(() => {
    // El navegador de las pruebas no tiene IntersectionObserver: aquí decide la prueba si se ve la cabecera.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(avisa: (entradas: { isIntersecting: boolean }[]) => void) {
          mira = (isIntersecting) => avisa([{ isIntersecting }]);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sale cuando la cabecera deja de verse, abre el menú y se quita al volver arriba', async () => {
    TestBed.configureTestingModule({
      imports: [PublicLayout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])],
    });
    const fixture = TestBed.createComponent(PublicLayout);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const barra = () => host.querySelector('.fija');
    expect(barra()).toBeNull();

    mira(false);
    await fixture.whenStable();
    expect([...barra()!.querySelectorAll('.nav a')].map((a) => a.textContent)).toContain('La Asociación');
    expect(barra()!.querySelector('.logo-letras')!.getAttribute('href')).toBe('/');

    // El menú es uno solo: el botón de la barra abre el mismo que el de la cabecera.
    const dialogos = host.querySelectorAll('dialog');
    expect(dialogos.length).toBe(1);
    dialogos[0].showModal = () => dialogos[0].setAttribute('open', '');
    barra()!.querySelector<HTMLButtonElement>('.boton-menu')!.click();
    expect(dialogos[0].hasAttribute('open')).toBe(true);

    mira(true);
    await fixture.whenStable();
    expect(barra()).toBeNull();
  });
});
