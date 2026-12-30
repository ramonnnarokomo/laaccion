import { ChangeDetectionStrategy, Component, ElementRef, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { CONTACT_EMAIL, SOCIAL_LINKS } from '../../core/seo/site-data';
import { RatoLectura } from './rato-lectura';
import { TemasMenu } from './temas-menu';

interface Seccion {
  nombre: string;
  enlace: string;
  /** Qué hay dentro, para quien entra por primera vez y no sabe qué es «La Mónada». */
  que: string;
}

/**
 * El menú de las tres rayas: todas las secciones, con lo que hay en cada una, un artículo para el rato que
 * se tenga, los temas del momento y las páginas del periódico.
 * Es un <dialog> del navegador: el teclado no se sale de él, Escape lo cierra y el foco vuelve al botón.
 */
@Component({
  selector: 'app-menu-lateral',
  imports: [RouterLink, RouterLinkActive, RatoLectura, TemasMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Volver atrás (o el gesto del móvil) con el menú abierto lo cierra: no se queda tapando la otra página.
  host: { '(window:popstate)': 'cerrar()' },
  styles: `
    :host {
      display: block;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 44px;
      min-height: 44px;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      color: var(--ink);
      font: 600 16px var(--sans);
      cursor: pointer;
      &:hover {
        color: var(--burgundy);
      }
    }
    svg {
      flex: none;
      display: block;
      stroke: currentColor;
      stroke-width: 2;
    }
    dialog {
      width: min(400px, 90vw);
      height: 100dvh;
      max-width: none;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
      background: var(--paper);
      color: var(--ink);
      overflow-y: auto;
      overscroll-behavior: contain;
      translate: -100% 0;
      transition:
        translate 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
        overlay 0.22s allow-discrete,
        display 0.22s allow-discrete;
      &[open] {
        translate: 0 0;
      }
      &::backdrop {
        background: rgba(29, 28, 26, 0.5);
      }
    }
    @starting-style {
      dialog[open] {
        translate: -100% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      dialog {
        transition: none;
      }
    }
    .dentro {
      padding: 14px 26px 30px;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .secciones {
      margin-top: 10px;
      border-top: 1px solid var(--ink);
      a {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 14px;
        padding: 10px 0;
        border-bottom: 1px solid var(--line);
      }
      strong {
        flex: none;
        font: var(--peso-titular) 23px/1.1 var(--titulares);
        letter-spacing: var(--letras-titular);
      }
      span {
        font: 14px/1.3 var(--sans);
        color: var(--stone);
        text-align: right;
      }
    }
    @media (max-width: 380px) {
      .dentro {
        padding-inline: 20px;
      }
    }
    @media (max-width: 345px) {
      .secciones span {
        display: none;
      }
    }
    .paginas {
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px solid var(--line);
      font: 15px/1.35 var(--sans);
      a {
        display: inline-block;
        padding: 6px 0;
      }
    }
    /* Dos columnas que se leen de arriba abajo: el periódico a la izquierda, cómo encontrarnos a la derecha. */
    .doble {
      display: grid;
      grid-template: repeat(5, auto) / 1fr 1fr;
      grid-auto-flow: column;
    }
    a:hover,
    a.active,
    a:hover strong,
    a.active strong {
      color: var(--burgundy);
    }
  `,
  template: `
    <button type="button" aria-haspopup="dialog" (click)="abrir()">
      <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true"><path d="M0 1h24M0 9h24M0 17h24" /></svg>
      <span class="rotulo">Menú</span>
    </button>

    <dialog #panel aria-label="Menú" (click)="pulsaFuera($event)">
      <div class="dentro">
        <button type="button" (click)="cerrar()">
          <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true"><path d="M4 1l16 16M20 1L4 17" /></svg>
          Cerrar
        </button>
        <nav aria-label="Todas las secciones">
          <ul class="secciones">
            @for (s of secciones; track s.enlace) {
              <li>
                <a [routerLink]="s.enlace" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="cerrar()">
                  <strong>{{ s.nombre }}</strong>
                  <span>{{ s.que }}</span>
                </a>
              </li>
            }
          </ul>
        </nav>
        <!-- Se piden al abrir el menú por primera vez: quien no lo abre no los descarga. -->
        @if (abierto()) {
          <app-rato-lectura (leer)="cerrar()" />
          <app-temas-menu (ir)="cerrar()" />
        }
        <nav aria-label="El periódico">
          <ul class="paginas doble">
            <li><a routerLink="/quienes-somos" (click)="cerrar()">Quiénes somos</a></li>
            <li><a routerLink="/aviso-legal" (click)="cerrar()">Aviso legal</a></li>
            <li><a routerLink="/privacidad" (click)="cerrar()">Privacidad</a></li>
            <li><a routerLink="/cookies" (click)="cerrar()">Cookies</a></li>
            <li><a href="/rss.xml">RSS</a></li>
            <li><a [href]="'mailto:' + email">Escríbenos</a></li>
            @for (red of redes; track red.url) {
              <li><a [href]="red.url" target="_blank" rel="noopener">{{ red.nombre }}</a></li>
            }
          </ul>
        </nav>
      </div>
    </dialog>
  `,
})
export class MenuLateral {
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  protected readonly email = CONTACT_EMAIL;
  protected readonly redes = SOCIAL_LINKS;

  protected readonly secciones: readonly Seccion[] = [
    { nombre: 'La Acción', enlace: '/seccion/la-accion', que: 'Ideas y actualidad' },
    { nombre: 'La Mónada', enlace: '/seccion/la-monada', que: 'Ideas diarias' },
    { nombre: 'La Asociación', enlace: '/seccion/la-asociacion', que: 'Cultura y sociedad' },
    { nombre: 'La Comunidad', enlace: '/seccion/la-comunidad', que: 'Participación' },
    { nombre: 'Encuestas', enlace: '/encuestas', que: 'Vota y mira qué sale' },
    { nombre: 'El Tablón', enlace: '/tablon', que: 'Convocatorias' },
    { nombre: 'Texto fundacional', enlace: '/texto-fundacional', que: 'Principios' },
  ];

  protected readonly abierto = signal(false);

  /** También lo abre el botón de la barra fija (ver PublicLayout). */
  abrir(): void {
    this.abierto.set(true);
    this.panel().nativeElement.showModal();
  }

  protected cerrar(): void {
    this.panel().nativeElement.close();
  }

  /** El fondo oscuro es parte del <dialog>: pulsar en él es pulsar en el propio diálogo, y lo cierra. */
  protected pulsaFuera(event: MouseEvent): void {
    if (event.target === this.panel().nativeElement) this.cerrar();
  }
}
