import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { CONTACT_EMAIL, EDITORS, SOCIAL_PROFILES } from '../../core/seo/site-data';
import { formatFecha } from '../../core/util/fecha.pipe';
import { MenuLateral } from './menu-lateral';

interface NavItem {
  label: string;
  link: string;
}

/**
 * Cabecera, secciones y pie de todas las páginas públicas. La portada lleva la cabecera grande, de
 * periódico, con los lemas y la fecha; dentro, el logo en letras y las secciones en una línea, para que lo
 * primero que se vea al entrar en una sección o en un artículo sea su contenido.
 */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MenuLateral],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="site-shell">
      <header class="cabecera" [class.cabecera--portada]="portada()">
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
                src="/img/logo-1120.webp"
                srcset="/img/logo-560.webp 560w, /img/logo-1120.webp 1120w"
                sizes="(max-width: 620px) 262px, 480px"
                width="1120"
                height="373"
                alt="LA ACCIÓN: pensamiento, cultura, democracia"
                fetchpriority="high"
              />
            </a>
            <p class="oreja">Fundado sobre<br />el pensamiento crítico</p>
          </div>
          <div class="folio">
            <span>EDICIÓN DIGITAL</span>
            <span class="fecha">{{ dia }}, {{ fecha }}</span>
            <span>LECTURA, ANÁLISIS Y PARTICIPACIÓN</span>
          </div>
        } @else {
          <app-menu-lateral />
          <a class="logo-letras" routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
            <img src="/img/logo-letras.webp" width="640" height="108" alt="LA ACCIÓN" />
          </a>
        }
        <nav class="nav" aria-label="Secciones">
          @for (item of nav; track item.link) {
            <a [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page">{{ item.label }}</a>
          }
        </nav>
      </header>

      <main id="contenido" tabindex="-1">
        <router-outlet />
      </main>

      <footer class="site-footer">
        <div>
          <a routerLink="/" aria-label="LA ACCIÓN, ir a la portada">
            <img src="/img/logo-letras.webp" width="640" height="108" alt="LA ACCIÓN" loading="lazy" />
          </a>
          <p>
            Periódico independiente y sin ánimo de lucro. Lo editan
            <a routerLink="/quienes-somos" fragment="editores">{{ editors }}</a>.
          </p>
          <p>© {{ year }} LA ACCIÓN</p>
        </div>
        <nav aria-label="Secciones, al pie">
          @for (item of nav; track item.link) {
            <a [routerLink]="item.link">{{ item.label }}</a>
          }
        </nav>
        <nav aria-label="Información legal">
          <a routerLink="/quienes-somos">Quiénes somos</a>
          <a routerLink="/aviso-legal">Aviso legal</a>
          <a routerLink="/privacidad">Privacidad</a>
          <a routerLink="/cookies">Cookies</a>
        </nav>
        <nav aria-label="Contacto y redes">
          <a [href]="'mailto:' + email">Escríbenos</a>
          <a [href]="instagram" target="_blank" rel="noopener">Instagram</a>
          <a href="/rss.xml">RSS</a>
        </nav>
      </footer>
    </div>
  `,
})
export class PublicLayout {
  private readonly router = inject(Router);

  protected readonly portada = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => ['', '/'].includes(this.router.url.split(/[?#]/)[0])),
    ),
    { requireSync: true },
  );

  /** La fecha de hoy en Madrid, igual en el servidor y en el navegador. */
  private readonly hoy = new Date();
  protected readonly dia = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'long' })
    .format(this.hoy)
    .replace(/^./, (letra) => letra.toUpperCase());
  protected readonly fecha = formatFecha(this.hoy);
  protected readonly year = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', year: 'numeric' }).format(this.hoy);

  /** «Alberto Marín Burguillo, … y …»: en el pie de todas las páginas, para lectores y buscadores. */
  protected readonly editors = new Intl.ListFormat('es', { type: 'conjunction' }).format(EDITORS.map((e) => e.name));
  protected readonly email = CONTACT_EMAIL;
  protected readonly instagram = SOCIAL_PROFILES[0];

  protected readonly nav: NavItem[] = [
    { label: 'La Acción', link: '/seccion/la-accion' },
    { label: 'La Mónada', link: '/seccion/la-monada' },
    { label: 'La Asociación', link: '/seccion/la-asociacion' },
    { label: 'Encuestas', link: '/encuestas' },
    { label: 'La Comunidad', link: '/seccion/la-comunidad' },
    { label: 'El Tablón', link: '/tablon' },
    { label: 'Texto fundacional', link: '/texto-fundacional' },
  ];
}
