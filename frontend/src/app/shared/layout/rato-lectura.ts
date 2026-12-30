import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ContentService } from '../../core/api/content.service';
import { toLoadState } from '../../core/util/load-state';
import { TipografiaPipe } from '../../core/util/tipografia.pipe';
import { headlineScale } from '../ui/headline-fit';

interface Rato {
  texto: string;
  cabe: (minutos: number) => boolean;
}

const RATOS: readonly Rato[] = [
  { texto: '4 min', cabe: (m) => m <= 4 },
  { texto: '6 min', cabe: (m) => m > 4 && m <= 6 },
  { texto: 'Con calma', cabe: (m) => m > 6 },
];

/**
 * «¿Cuánto tiempo tienes?»: el lector dice de qué rato dispone y se le propone un artículo que cabe en
 * él, empezando por el más reciente. No guarda nada de lo que lee ni de lo que elige.
 */
@Component({
  selector: 'app-rato-lectura',
  imports: [RouterLink, TipografiaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      margin-top: 22px;
      padding: 17px 18px 18px;
      background: var(--cream);
    }
    h2 {
      margin: 0 0 12px;
      font-size: 22px;
      line-height: 1.1;
    }
    .ratos {
      display: grid;
      grid-template-columns: 1fr 1fr 1.35fr;
      gap: 8px;
    }
    button {
      min-height: 44px;
      padding: 0 6px;
      border: 1px solid var(--line);
      background: var(--paper);
      color: var(--ink);
      font: 600 15px var(--sans);
      cursor: pointer;
      &:hover {
        border-color: var(--burgundy);
        color: var(--burgundy);
      }
      &[aria-pressed='true'] {
        border-color: var(--burgundy);
        background: var(--burgundy);
        color: var(--paper);
      }
    }
    .propuesta:not(:empty) {
      margin-top: 15px;
    }
    a {
      display: block;
      &:hover strong {
        color: var(--burgundy);
      }
    }
    strong {
      display: block;
      font: var(--peso-titular) calc(21px * var(--escala, 1)) / 1.1 var(--titulares);
      letter-spacing: calc(var(--letras-titular) + (1 - var(--escala, 1)) * 0.09em);
      word-spacing: var(--palabras-titular);
      text-wrap: balance;
    }
    span,
    p {
      display: block;
      margin: 6px 0 0;
      font: 15px/1.4 var(--sans);
      color: var(--stone);
    }
    .otro {
      min-height: 32px;
      margin-top: 6px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--burgundy);
      text-decoration: underline;
      text-underline-offset: 4px;
    }
  `,
  template: `
    <section aria-labelledby="rato-titulo">
      <h2 id="rato-titulo">¿Cuánto tiempo tienes?</h2>
      <div class="ratos" role="group" aria-labelledby="rato-titulo">
        @for (r of ratos; track r.texto) {
          <button type="button" [attr.aria-pressed]="rato() === r" (click)="elige(r)">{{ r.texto }}</button>
        }
      </div>
      <div class="propuesta" aria-live="polite">
        @if (propuesta(); as a) {
          <a [routerLink]="['/articulo', a.slug]" (click)="leer.emit()">
            <strong [style.--escala]="escala(a.title)">{{ a.title | tipografia }}</strong>
            <span>Por {{ a.author }}, {{ a.readingMinutes }}&nbsp;min</span>
          </a>
          @if (candidatos().length > 1) {
            <button type="button" class="otro" (click)="vuelta.set(vuelta() + 1)">Proponme otro</button>
          }
        } @else if (rato()) {
          <p>{{ aviso() }}</p>
        }
      </div>
    </section>
  `,
})
export class RatoLectura {
  /** Se ha pulsado el artículo propuesto: el menú se cierra. */
  readonly leer = output<void>();

  private readonly router = inject(Router);
  protected readonly ratos = RATOS;
  protected readonly escala = headlineScale;
  protected readonly rato = signal<Rato | null>(null);
  protected readonly vuelta = signal(0);
  /** El artículo que ya está leyendo no se le propone. */
  private readonly abierto = signal('');
  private readonly state = toSignal(toLoadState(inject(ContentService).articles({ size: 50 })), { requireSync: true });

  protected readonly candidatos = computed(() => {
    const s = this.state();
    const rato = this.rato();
    if (s.status !== 'ok' || !rato) return [];
    return s.data.content.filter((a) => rato.cabe(a.readingMinutes) && a.slug !== this.abierto());
  });
  protected readonly propuesta = computed(() => {
    const lista = this.candidatos();
    return lista.length ? lista[this.vuelta() % lista.length] : null;
  });
  protected readonly aviso = computed(() => {
    const status = this.state().status;
    if (status === 'loading') return 'Buscando…';
    return status === 'ok' ? 'De ese rato no tenemos ninguno más todavía.' : 'Ahora mismo no podemos buscarlo.';
  });

  protected elige(rato: Rato): void {
    this.abierto.set(/^\/articulo\/([^?#]+)/.exec(this.router.url)?.[1] ?? '');
    this.vuelta.set(0);
    this.rato.set(rato);
  }
}
