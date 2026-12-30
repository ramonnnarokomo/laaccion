import { ViewportScroller } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { EDITORS } from '../../core/seo/site-data';
import { formatFecha } from '../../core/util/fecha.pipe';
import { Redes } from '../ui/redes';
import { MenuLateral } from './menu-lateral';

interface NavItem {
  label: string;
  link: string;
}

/** Alto de la barra fija, en px (el mismo que --alto-fija en styles.scss). */
const ALTO_FIJA = 56;

/**
 * El logo, en una imagen por tamaño. Un SVG tan pequeño y con trazos tan finos lo pinta la tarjeta gráfica, y a
 * tamaño normal le salen los rayos y el lema a trocitos. Estas van a su medida exacta en píxeles y se ven como son;
 * el SVG queda para cuando se amplía la página.
 */
const srcset = (nombre: string, anchos: number[], svg: number) =>
  [...anchos.map((w) => `/img/${nombre}-${w}.webp ${w}w`), `/img/${nombre}.svg ${svg}w`].join(', ');

/**
 * Cabecera, secciones y pie de todas las páginas públicas. La portada lleva la cabecera grande, de
 * periódico, con los lemas y la fecha; dentro, el logo en letras y las secciones en una línea, para que lo
 * primero que se vea al entrar en una sección o en un artículo sea su contenido.
 * Al bajar, cuando la cabecera sale de la pantalla, se queda arriba una barra fija y compacta con el menú, el
 * logo y las secciones que quepan.
 */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MenuLateral, Redes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="site-shell">
      <header #cabecera class="cabecera" [class.cabecera--portada]="portada()">
        <div class="lemas">
          <span>PENSAMIENTO · CULTURA · DEMOCRACIA</span>
          <span>Una publicación independiente</span>
        </div>
        @if (portada()) {
          <div class="masthead">
            <div class="lado">
              <p class="oreja">Ideas para comprender<br />nuestro tiempo</p>
              <app-menu-lateral />
            </div>
            <a class="brand-logo" routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
              <img
                src="/img/logo.svg"
                [attr.srcset]="logo"
                sizes="(max-width: 620px) 246px, 420px"
                width="1680"
                height="560"
                alt="LA ACCIÓN: pensamiento, cultura, democracia"
                fetchpriority="high"
              />
            </a>
            <p class="oreja">Fundado sobre<br />el pensamiento crítico</p>
          </div>
          <div class="folio">
            <span>EDICIÓN DIGITAL</span>
            <span class="fecha">{{ fecha() }}</span>
            <span>LECTURA, ANÁLISIS Y PARTICIPACIÓN</span>
          </div>
        } @else {
          <app-menu-lateral />
          <a class="logo-letras" routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
            <img src="/img/logo-letras.svg" [attr.srcset]="logoDentro" sizes="(min-width: 1024px) and (pointer: fine) 181px, (max-width: 620px) 170px, 198px" width="1318" height="240" alt="LA ACCIÓN" />
          </a>
        }
        <nav class="nav" aria-label="Secciones">
          @for (item of nav; track item.link) {
            <a [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page">{{ item.label }}</a>
          }
        </nav>
      </header>

      @if (fija()) {
        <nav class="fija" aria-label="Secciones, siempre a mano">
          <div class="fija-dentro">
            <button type="button" class="boton-menu" aria-haspopup="dialog" (click)="menu()?.abrir()">
              <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true"><path d="M0 1h24M0 9h24M0 17h24" /></svg>
              <span class="rotulo">Menú</span>
            </button>
            <a class="logo-letras" routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
              <img src="/img/logo-letras.svg" [attr.srcset]="logoBarra" sizes="(min-width: 1024px) and (pointer: fine) 132px, 148px" width="1318" height="240" alt="LA ACCIÓN" />
            </a>
            <div class="nav">
              @for (item of nav; track item.link) {
                <a [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page">{{ item.label }}</a>
              }
            </div>
          </div>
        </nav>
      }

      <main id="contenido" tabindex="-1">
        <router-outlet />
      </main>

      <footer class="site-footer">
        <div>
          <a routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
            <img src="/img/logo-letras.svg" [attr.srcset]="logoPie" sizes="(min-width: 1024px) and (pointer: fine) 148px, 170px" width="1318" height="240" alt="LA ACCIÓN" loading="lazy" />
          </a>
          <p>
            Periódico independiente y sin ánimo de lucro. Editado por
            <a routerLink="/quienes-somos" fragment="editores">{{ editors }}</a>.
          </p>
          <p>© {{ year }} LA ACCIÓN</p>
        </div>
        <nav aria-label="Secciones, al pie">
          @for (item of nav; track item.link) {
            <a [routerLink]="item.link">{{ item.label }}</a>
          }
        </nav>
        <nav aria-label="Sobre LA ACCIÓN">
          <a routerLink="/quienes-somos">Quiénes somos</a>
          <a routerLink="/como-trabajamos">Cómo trabajamos</a>
          <a routerLink="/aviso-legal">Aviso legal</a>
          <a routerLink="/privacidad">Privacidad</a>
          <a routerLink="/cookies">Cookies</a>
        </nav>
        <nav aria-label="Contacto y redes">
          <a routerLink="/seccion/la-comunidad" fragment="escribe">Publica tu texto</a>
          <a routerLink="/contacto">Escríbenos</a>
          <a href="/rss.xml">RSS</a>
          <app-redes />
        </nav>
      </footer>
    </div>
  `,
})
export class PublicLayout {
  private readonly router = inject(Router);

  // Cada sitio, con su medida y las de más densidad. No llevan las de los otros: Chrome aprovecharía una más grande que
  // ya tuviera cargada y la encogería.
  protected readonly logo = srcset('logo', [420, 525, 630, 738, 840], 1680);
  protected readonly logoDentro = srcset('logo-letras', [181, 264, 363, 544], 1318);
  protected readonly logoBarra = srcset('logo-letras', [132, 198, 264, 363, 544], 1318);
  protected readonly logoPie = srcset('logo-letras', [148, 198, 264, 363, 544], 1318);

  protected readonly portada = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => ['', '/'].includes(this.router.url.split(/[?#]/)[0])),
    ),
    { requireSync: true },
  );

  protected readonly menu = viewChild(MenuLateral);
  private readonly cabecera = viewChild.required<ElementRef<HTMLElement>>('cabecera');
  /** La cabecera ha salido de la pantalla: toca enseñar la barra fija. */
  protected readonly fija = signal(false);

  /** El momento actual, que se pone al día en cada cambio de minuto (solo en el navegador). */
  private readonly ahora = signal(new Date());
  /** «Miércoles, 30 de diciembre de 2026, 03:24», en hora de Madrid. */
  protected readonly fecha = computed(() => {
    const dia = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long' }).format(this.ahora());
    return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${formatFecha(this.ahora(), 'completa')}`;
  });
  protected readonly year = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', year: 'numeric' }).format(this.ahora());

  /** «Alberto Marín Burguillo, … y …»: en el pie de todas las páginas, para lectores y buscadores. */
  protected readonly editors = new Intl.ListFormat('es', { type: 'conjunction' }).format(EDITORS.map((e) => e.name));

  protected readonly nav: NavItem[] = [
    { label: 'La Acción', link: '/seccion/la-accion' },
    { label: 'La Mónada', link: '/seccion/la-monada' },
    { label: 'La Asociación', link: '/seccion/la-asociacion' },
    { label: 'Encuestas', link: '/encuestas' },
    { label: 'La Comunidad', link: '/seccion/la-comunidad' },
    { label: 'El Tablón', link: '/tablon' },
    { label: 'Texto fundacional', link: '/texto-fundacional' },
  ];

  constructor() {
    let espera: ReturnType<typeof setTimeout> | undefined;
    const alMinuto = () => {
      espera = setTimeout(() => {
        this.ahora.set(new Date());
        alMinuto();
      }, 60_000 - (Date.now() % 60_000));
    };
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => clearTimeout(espera));

    // Los enlaces a una parte de la página («#editores») la dejan debajo de la barra fija, no tapada por ella.
    inject(ViewportScroller).setOffset([0, ALTO_FIJA + 16]);

    afterNextRender(() => {
      alMinuto();
      const vigia = new IntersectionObserver(([entrada]) => this.fija.set(!entrada.isIntersecting), {
        rootMargin: `-${ALTO_FIJA}px 0px 0px`,
      });
      vigia.observe(this.cabecera().nativeElement);
      destroyRef.onDestroy(() => vigia.disconnect());
    });
  }
}
