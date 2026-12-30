import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewEncapsulation, afterNextRender, inject, input, signal, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

/** Una parte de la página, para el índice: el ancla de su h2 y su título. */
export interface Parte {
  id: string;
  titulo: string;
}

/**
 * Las páginas del propio periódico (cómo trabajamos, aviso legal, privacidad, cookies): el texto y, al lado, el índice de
 * lo que hay, que sigue la lectura. En el móvil, el índice se abre encima del texto.
 * Los estilos valen también para lo que se mete dentro, por eso no van encapsulados: todo cuelga de .casa.
 */
@Component({
  selector: 'app-pagina-casa',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './pagina-casa.scss',
  template: `
    <article class="casa" [class.casa--numerada]="numerada()">
      <header class="page-head">
        <h1>{{ titulo() }}</h1>
        @if (entradilla()) {
          <p class="lead">{{ entradilla() }}</p>
        }
      </header>
      <div class="casa-dentro">
        <nav class="indice" [class.abierto]="abierto()" aria-label="En esta página">
          <button type="button" [attr.aria-expanded]="abierto()" (click)="abierto.set(!abierto())">En esta página</button>
          <ol>
            @for (p of partes(); track p.id) {
              <li>
                <a [routerLink]="[]" [fragment]="p.id" [attr.aria-current]="aqui() === p.id ? 'location' : null" (click)="abierto.set(false)">{{ p.titulo }}</a>
              </li>
            }
          </ol>
        </nav>
        <div class="prose casa-texto" #texto>
          <ng-content />
          @if (actualizada()) {
            <p class="actualizada">Última actualización: {{ actualizada() }}.</p>
          }
        </div>
      </div>
    </article>
  `,
})
export class PaginaCasa {
  readonly titulo = input.required<string>();
  readonly entradilla = input('');
  readonly partes = input.required<readonly Parte[]>();
  /** Los textos legales llevan sus apartados numerados, para poder citarlos. */
  readonly numerada = input(false);
  readonly actualizada = input('');

  protected readonly abierto = signal(false);
  /** La parte que se está leyendo. */
  protected readonly aqui = signal('');
  private readonly texto = viewChild.required<ElementRef<HTMLElement>>('texto');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const titulos = [...this.texto().nativeElement.querySelectorAll<HTMLElement>(':scope > h2[id]')];
      if (!titulos.length) return;
      let pedido = 0;
      const mira = () => {
        pedido = 0;
        // La última parte cuyo título ya ha pasado del primer tercio de la pantalla.
        const leida = titulos.filter((t) => t.getBoundingClientRect().top < innerHeight / 3).at(-1);
        this.aqui.set(leida?.id ?? '');
      };
      const alMover = () => (pedido ||= requestAnimationFrame(mira));
      mira();
      addEventListener('scroll', alMover, { passive: true });
      destroyRef.onDestroy(() => {
        cancelAnimationFrame(pedido);
        removeEventListener('scroll', alMover);
      });
    });
  }
}
