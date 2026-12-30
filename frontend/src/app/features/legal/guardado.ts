import { ChangeDetectionStrategy, Component, DOCUMENT, afterNextRender, computed, inject, signal } from '@angular/core';
import { leeVotos, olvidaVotos } from '../../core/util/votos';

const COOKIE = 'XSRF-TOKEN';

/**
 * Lo que LA ACCIÓN tiene guardado ahora mismo en este navegador, y un botón para borrarlo. Lo mira el propio navegador: no
 * se manda a ningún sitio.
 */
@Component({
  selector: 'app-guardado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dl {
      margin: 0 0 18px;
      font: 16px/1.5 var(--sans);
    }
    dl > div {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 9px 0;
      border-top: 1px solid var(--line);
    }
    dd {
      margin: 0;
      font-weight: 600;
      text-align: right;
    }
    .btn {
      background: var(--paper);
    }
    p {
      margin: 14px 0 0;
      font: 15px/1.5 var(--sans);
      color: var(--stone);
      &:empty {
        display: none;
      }
    }
  `,
  template: `
    <section class="en-corto" aria-labelledby="guardado">
      <h2 id="guardado">Lo que hay ahora en tu navegador</h2>
      <dl>
        <div>
          <dt>Cookie de seguridad</dt>
          <dd>{{ cookie() === null ? '…' : cookie() ? 'Puesta' : 'No está' }}</dd>
        </div>
        <div>
          <dt>Encuestas en las que has votado</dt>
          <dd>{{ votos() === null ? '…' : votos() || 'Ninguna' }}</dd>
        </div>
      </dl>
      <button class="btn" type="button" [disabled]="vacio()" (click)="borra()">Borrarlo todo</button>
      <p role="status">{{ aviso() }}</p>
    </section>
  `,
})
export class Guardado {
  private readonly document = inject(DOCUMENT);
  /** null hasta que el navegador lo mira: el servidor no puede saberlo. */
  protected readonly cookie = signal<boolean | null>(null);
  protected readonly votos = signal<number | null>(null);
  protected readonly aviso = signal('');
  protected readonly vacio = computed(() => !this.cookie() && !this.votos());

  constructor() {
    afterNextRender(() => this.mira());
  }

  protected borra(): void {
    const habiaVotos = !!this.votos();
    olvidaVotos();
    this.document.cookie = `${COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    this.mira();
    this.aviso.set(
      (this.vacio() ? 'Borrado.' : 'Hemos borrado lo que hemos podido; el resto, desde tu navegador.') +
        ' La cookie de seguridad volverá si sigues leyendo.' +
        (habiaVotos ? ' Votar dos veces en la misma encuesta sigue sin poderse: reconoce tu conexión.' : ''),
    );
  }

  private mira(): void {
    this.cookie.set(new RegExp(`(?:^|;\\s*)${COOKIE}=[^;]`).test(this.document.cookie));
    this.votos.set(leeVotos().length);
  }
}
