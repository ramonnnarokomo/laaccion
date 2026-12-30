import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { ContactPage } from './contact-page';

async function abre(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'contacto', component: ContactPage }])] });
  const h = await RouterTestingHarness.create(url);
  await h.fixture.whenStable();
  return h.routeNativeElement as HTMLElement;
}
const gmail = (caja: Element) => new URL(caja.querySelector<HTMLAnchorElement>('app-abrir-correo a')!.href).searchParams;

describe('Escríbenos', () => {
  it('la dirección se ve escrita y se abre sin programa de correo', async () => {
    const el = await abre('/contacto');
    expect(el.querySelector('.direccion strong')!.textContent).toBe('contacto@laaccion.com');
    expect(gmail(el.querySelector('.direccion')!).get('to')).toBe('contacto@laaccion.com');
    expect(el.querySelectorAll('details[open]').length).toBe(0);
  });

  it('desde un artículo se llega al aviso de error abierto y con el enlace puesto', async () => {
    const el = await abre('/contacto?articulo=el-29n-no-vas-a-elegir-a-nadie#error');
    const abierto = el.querySelector('details[open]')!;
    expect(abierto.id).toBe('error');
    expect(gmail(abierto).get('body')).toContain('/articulo/el-29n-no-vas-a-elegir-a-nadie\n');
  });

  it('un artículo con una dirección rara no se cuela en el mensaje', async () => {
    const el = await abre(`/contacto?articulo=${encodeURIComponent('//malo.com/x?y')}#error`);
    expect(gmail(el.querySelector('details[open]')!).get('body')).toMatch(/^Artículo: \n/);
  });
});
