import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { EDITORS } from '../../core/seo/site-data';

type LegalKind = 'aviso' | 'privacidad' | 'cookies';

const META: Record<LegalKind, { title: string; path: string }> = {
  aviso: { title: 'Aviso legal', path: '/aviso-legal' },
  privacidad: { title: 'Política de privacidad', path: '/privacidad' },
  cookies: { title: 'Política de cookies', path: '/cookies' },
};

/**
 * Textos legales (LSSI-CE, RGPD/LOPDGDD). Proyecto sin ánimo de lucro y sin personalidad jurídica: no se
 * publican NIF ni domicilio. Si algún día hay ingresos (anuncios, donaciones, suscripciones), habrá que
 * añadir los datos del titular (lo ideal: una asociación con su propio NIF). Conviene que lo revise un profesional.
 */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .legal {
      max-width: 720px;
      margin: 0 auto;
    }
    .legal .page-head h1 {
      font-size: clamp(36px, 5vw, 58px);
    }
    h2 {
      font-size: 26px;
      font-weight: 500;
      margin: 32px 0 10px;
    }
    /* Las tablas de los artículos no parten sus líneas y se desplazan de lado. Aquí hay frases enteras:
       tienen que partirse, o la base legal y los plazos se quedan fuera de la pantalla. */
    .legal .prose table {
      display: table;
      width: 100%;
      border-collapse: collapse;
      font: 15px/1.5 var(--sans);
      margin: 10px 0 24px;
    }
    .legal .prose :is(th, td) {
      white-space: normal;
      text-align: left;
      vertical-align: top;
      border: 0;
      border-bottom: 1px solid var(--line);
      padding: 11px 16px 11px 0;
    }
    .legal .prose tbody tr:nth-child(even) {
      background: none;
    }
    .legal .prose th {
      min-width: 110px;
      font-size: 15px;
      letter-spacing: 0;
      text-transform: none;
    }
    .legal .prose thead th {
      border-bottom: 2px solid var(--ink);
      color: var(--burgundy);
    }
    /* En el móvil, una ficha por actividad, con el nombre de cada dato encima. */
    @media (max-width: 700px) {
      .legal .prose table,
      .legal .prose tbody,
      .legal .prose tr,
      .legal .prose tbody :is(th, td) {
        display: block;
      }
      .legal .prose thead {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      .legal .prose tr {
        padding: 16px 0;
        border-top: 1px solid var(--ink);
      }
      .legal .prose tbody :is(th, td) {
        border: 0;
        padding: 0;
      }
      .legal .prose tbody th {
        font-size: 17px;
      }
      .legal .prose td::before {
        content: attr(data-columna);
        display: block;
        margin-top: 10px;
        font-size: 13px;
        font-weight: 700;
        color: var(--burgundy);
      }
    }
    .updated {
      font: 14px var(--sans);
      color: var(--stone);
      margin-top: 36px;
    }
  `,
  templateUrl: './legal-page.html',
})
export class LegalPage {
  protected readonly kind: LegalKind = inject(ActivatedRoute).snapshot.data['legal'];
  /** Los mismos editores que en Quiénes somos y en el pie (site-data.ts), para que no se desincronicen. */
  protected readonly editors = new Intl.ListFormat('es', { type: 'conjunction' }).format(EDITORS.map((e) => e.name));

  constructor() {
    const meta = META[this.kind];
    inject(SeoService).set({ title: meta.title, path: meta.path });
  }

  protected readonly title = META[this.kind].title;
}
