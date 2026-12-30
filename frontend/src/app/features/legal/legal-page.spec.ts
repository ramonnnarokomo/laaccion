import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { CLAVE_VOTOS } from '../../core/util/votos';
import { MethodPage } from '../method/method-page';
import { LegalPage } from './legal-page';

async function monta(pagina: Type<unknown>, legal?: string) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), ...(legal ? [{ provide: ActivatedRoute, useValue: { snapshot: { data: { legal } } } }] : [])],
  });
  const f = TestBed.createComponent(pagina);
  await f.whenStable();
  return { f, el: f.nativeElement as HTMLElement };
}
const limpio = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();

describe('las páginas de la casa', () => {
  const paginas: [string, Type<unknown>, string?][] = [
    ['aviso legal', LegalPage, 'aviso'],
    ['privacidad', LegalPage, 'privacidad'],
    ['cookies', LegalPage, 'cookies'],
    ['cómo trabajamos', MethodPage],
  ];
  for (const [nombre, pagina, legal] of paginas) {
    it(`${nombre}: el índice dice lo mismo que los títulos, y en el mismo orden`, async () => {
      const { el } = await monta(pagina, legal);
      const indice = [...el.querySelectorAll('.indice a')].map((a) => [a.getAttribute('href')!.split('#')[1], limpio(a)]);
      const titulos = [...el.querySelectorAll('.casa-texto > h2')].map((h) => [h.id, limpio(h)]);
      expect(titulos.length).toBeGreaterThan(4);
      expect(indice).toEqual(titulos);
    });
  }

  it('privacidad: cada caso lleva sus cuatro datos y su atajo', async () => {
    const { el } = await monta(LegalPage, 'privacidad');
    const casos = [...el.querySelectorAll('.lo-tuyo a')].map((a) => a.getAttribute('href')!.split('#')[1]);
    expect(casos.length).toBe(8);
    for (const id of casos) {
      const ficha = el.querySelector(`h3#${id} + .ficha`)!;
      expect([...ficha.querySelectorAll('dd')].filter((d) => limpio(d)).length, id).toBe(4);
    }
  });
});

describe('lo que hay guardado en el navegador', () => {
  afterEach(() => {
    localStorage.clear();
    document.cookie = 'XSRF-TOKEN=; Max-Age=0; Path=/';
  });

  it('lo enseña y lo borra', async () => {
    localStorage.setItem(CLAVE_VOTOS, '[4,7]');
    document.cookie = 'XSRF-TOKEN=abc; Path=/';
    const { f, el } = await monta(LegalPage, 'cookies');
    const datos = () => [...el.querySelectorAll('app-guardado dd')].map(limpio);
    expect(datos()).toEqual(['Puesta', '2']);
    const boton = el.querySelector<HTMLButtonElement>('app-guardado button')!;
    boton.click();
    await f.whenStable();
    expect(datos()).toEqual(['No está', 'Ninguna']);
    expect(localStorage.getItem(CLAVE_VOTOS)).toBeNull();
    expect(boton.disabled).toBe(true);
  });
});
