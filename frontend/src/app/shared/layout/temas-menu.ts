import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Tag } from '../../core/api/models';
import { ContentService } from '../../core/api/content.service';

/** Los temas de los que más se ha escrito últimamente. Si la API no responde, no ocupa sitio. */
@Component({
  selector: 'app-temas-menu',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    section {
      margin-top: 22px;
    }
    h2 {
      margin: 0 0 5px;
      font-size: 22px;
      line-height: 1.1;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 0 15px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: block;
      padding: 6px 0;
      font: 500 16px/1.35 var(--sans);
      &::before {
        content: '#';
        color: var(--burgundy);
      }
      &:hover {
        color: var(--burgundy);
      }
    }
  `,
  template: `
    @if (temas().length) {
      <section aria-labelledby="temas-titulo">
        <h2 id="temas-titulo">De qué hablamos</h2>
        <ul>
          @for (t of temas(); track t.slug) {
            <li><a [routerLink]="['/etiqueta', t.slug]" (click)="ir.emit()">{{ t.name }}</a></li>
          }
        </ul>
      </section>
    }
  `,
})
export class TemasMenu {
  /** Se ha pulsado un tema: el menú se cierra. */
  readonly ir = output<void>();
  protected readonly temas = toSignal(
    inject(ContentService)
      .trendingTags(8)
      .pipe(catchError(() => of<Tag[]>([]))),
    { initialValue: [] as Tag[] },
  );
}
