import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { EscribeTu, cartaComunidad } from './escribe-tu';

describe('el correo para La Comunidad', () => {
  it('lleva el titular y la firma', () => {
    const c = cartaComunidad(' ¿Quién paga la luz & el gas? ', 'Ana Núñez');
    expect(c.asunto).toBe('Para La Comunidad: ¿Quién paga la luz & el gas?');
    expect(c.cuerpo).toContain('Titular: ¿Quién paga la luz & el gas?\nFirma: Ana Núñez\n');
  });

  it('sin titular también sirve', () => {
    expect(cartaComunidad('', '').asunto).toBe('Para La Comunidad');
  });
});

describe('el artículo en blanco', () => {
  async function monta(detalle: boolean) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(EscribeTu);
    f.componentRef.setInput('detalle', detalle);
    await f.whenStable();
    return { f, el: f.nativeElement as HTMLElement };
  }

  it('al pulsar el botón se elige con qué correo, con lo escrito ya puesto', async () => {
    const { f, el } = await monta(false);
    const campo = el.querySelector('textarea')!;
    campo.value = 'Mi barrio\nse inunda';
    campo.dispatchEvent(new Event('input'));
    expect(el.querySelector('app-abrir-correo')).toBeNull();
    el.querySelector<HTMLButtonElement>('.btn--primary')!.click();
    await f.whenStable();
    const enlaces = [...el.querySelectorAll<HTMLAnchorElement>('app-abrir-correo a')].map((a) => new URL(a.href));
    expect(enlaces.map((u) => u.protocol + u.host)).toEqual(['https:mail.google.com', 'https:outlook.live.com', 'mailto:']);
    expect(enlaces[0].searchParams.get('su')).toBe('Para La Comunidad: Mi barrio se inunda');
  });

  it('en la portada enlaza a las condiciones y en La Comunidad las enseña', async () => {
    expect((await monta(false)).el.querySelector('.invita a')!.getAttribute('href')).toBe('/seccion/la-comunidad#escribe');
    TestBed.resetTestingModule();
    expect((await monta(true)).el.querySelectorAll('.condiciones li').length).toBe(4);
  });
});
