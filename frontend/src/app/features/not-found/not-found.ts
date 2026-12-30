import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { injectHttpStatus } from '../../core/util/http-status';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    h1 {
      margin: 0 0 10px;
      font-size: clamp(28px, 5vw, 40px);
      line-height: 1.1;
      font-weight: 500;
      color: var(--ink);
    }
  `,
  template: `
    <div class="state">
      <h1>Esta página no existe</h1>
      <p>Puede que el enlace esté mal o que la hayamos movido.</p>
      <a class="read-link" routerLink="/">Volver a la portada</a>
    </div>
  `,
})
export class NotFound {
  constructor() {
    injectHttpStatus()(404);
    inject(SeoService).set({ title: 'Página no encontrada', path: '/404', noindex: true });
  }
}
