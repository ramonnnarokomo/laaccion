import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ContentService } from '../../core/api/content.service';

/**
 * La encuesta abierta más reciente, como una papeleta: cada respuesta lleva a su encuesta ya marcada y
 * allí se confirma el voto. Si no hay ninguna abierta (o la API no responde), no ocupa sitio.
 */
@Component({
  selector: 'app-encuesta-abierta',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .papeleta {
      padding: 20px 22px 22px;
      background: var(--cream);
    }
    h2 {
      margin: 0 0 14px;
      font-size: 24px;
      line-height: 1.12;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: flex;
      align-items: center;
      gap: 11px;
      min-height: 46px;
      padding: 9px 13px;
      background: var(--paper);
      border: 1px solid var(--line);
      font: 500 16px/1.35 var(--sans);
      &::before {
        content: '';
        flex: none;
        width: 16px;
        height: 16px;
        border: 1.5px solid var(--stone);
      }
      &:hover {
        border-color: var(--burgundy);
        color: var(--burgundy);
        &::before {
          border-color: var(--burgundy);
          box-shadow: inset 0 0 0 3px var(--paper);
          background: var(--burgundy);
        }
      }
    }
  `,
  template: `
    @if (encuesta(); as p) {
      <section class="papeleta" aria-labelledby="papeleta-pregunta">
        <h2 id="papeleta-pregunta">{{ p.question }}</h2>
        <ul>
          @for (o of p.options; track o.id) {
            <li><a [routerLink]="['/encuestas', p.id]" [queryParams]="{ voto: o.id }">{{ o.label }}</a></li>
          }
        </ul>
      </section>
    }
  `,
})
export class EncuestaAbierta {
  protected readonly encuesta = toSignal(
    inject(ContentService)
      .polls(0, 10)
      .pipe(
        map((page) => page.content.find((p) => p.status === 'OPEN') ?? null),
        catchError(() => of(null)),
      ),
    { initialValue: null },
  );
}
