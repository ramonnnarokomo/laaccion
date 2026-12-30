import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { separaCredito } from '../../core/util/licencia';

/** «Foto: Ana López, CC BY-SA 4.0, Wikimedia Commons», con el autor enlazado a la foto y la licencia a su texto. */
@Component({
  selector: 'app-credito-foto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      text-decoration: underline;
      text-decoration-color: var(--line);
      text-underline-offset: 3px;
      &:hover {
        color: var(--burgundy);
        text-decoration-color: currentColor;
      }
    }
  `,
  template: `
    @let c = partes();
    Foto:&ngsp;
    @if (url(); as u) {<a [href]="u" target="_blank" rel="noopener">{{ c.autor }}</a>} @else {{{ c.autor }}}
    @if (c.licencia) {,&ngsp;@if (c.licenciaUrl) {<a [href]="c.licenciaUrl" target="_blank" rel="license noopener">{{ c.licencia }}</a>} @else {{{ c.licencia }}}}{{ c.resto }}
  `,
})
export class CreditoFoto {
  readonly credito = input.required<string>();
  readonly url = input<string | null>(null);
  protected readonly partes = computed(() => separaCredito(this.credito()));
}
