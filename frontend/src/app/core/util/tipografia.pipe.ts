import { Pipe, PipeTransform } from '@angular/core';

/**
 * «1,5 %» lleva un espacio (norma de la RAE), pero no puede partirse: si no, el % empieza la línea
 * siguiente. Lo mismo con «20 €». Se pega la cifra a su símbolo con un espacio que no se parte.
 */
export function pegaCifras(text: string): string {
  return text.replace(/(\d) (?=[%‰€$º])/g, '$1\u00a0');
}

@Pipe({ name: 'tipografia' })
export class TipografiaPipe implements PipeTransform {
  transform(text: string | null | undefined): string {
    return pegaCifras(text ?? '');
  }
}
