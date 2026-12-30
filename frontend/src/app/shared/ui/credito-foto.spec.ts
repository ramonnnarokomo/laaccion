import { TestBed } from '@angular/core/testing';
import { CreditoFoto } from './credito-foto';

describe('crédito bajo la foto', () => {
  async function pinta(credito: string, url: string | null) {
    const fixture = TestBed.createComponent(CreditoFoto);
    fixture.componentRef.setInput('credito', credito);
    fixture.componentRef.setInput('url', url);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    return { texto: host.textContent!.replace(/\s+/g, ' ').trim(), enlaces: [...host.querySelectorAll('a')].map((a) => `${a.textContent} -> ${a.href}`) };
  }

  it('enlaza la foto original y la licencia', async () => {
    const { texto, enlaces } = await pinta('Ana López, CC BY-SA 4.0 (recortada), Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:X.jpg');
    expect(texto).toBe('Foto: Ana López, CC BY-SA 4.0 (recortada), Wikimedia Commons');
    expect(enlaces).toEqual([
      'Ana López -> https://commons.wikimedia.org/wiki/File:X.jpg',
      'CC BY-SA 4.0 -> https://creativecommons.org/licenses/by-sa/4.0/deed.es',
    ]);
  });

  it('sin enlace ni licencia, solo el nombre', async () => {
    const { texto, enlaces } = await pinta('Archivo Histórico del PCE', null);
    expect(texto).toBe('Foto: Archivo Histórico del PCE');
    expect(enlaces).toEqual([]);
  });
});
