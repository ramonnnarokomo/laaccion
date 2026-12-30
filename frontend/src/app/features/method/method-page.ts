import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_NAME, SeoService, absoluteUrl } from '../../core/seo/seo.service';
import { ORG_ID, WEBSITE_ID, breadcrumbNode, organizationNode } from '../../core/seo/site-data';
import { PaginaCasa, Parte } from '../../shared/ui/pagina-casa';

/**
 * Cómo trabajamos: las normas, quién firma, cómo se hace un artículo de la redacción automática (lo que dice GUIA.md del repo
 * laaccion-redaccion: si cambia allí, hay que cambiarlo aquí), las fotos, las encuestas y los errores.
 * Página estática: se genera en el build (prerender).
 */
@Component({
  selector: 'app-method-page',
  imports: [RouterLink, PaginaCasa],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .btn {
      background: var(--paper);
      text-decoration: none;
    }
  `,
  templateUrl: './method-page.html',
})
export class MethodPage {
  protected readonly partes: readonly Parte[] = [
    { id: 'normas', titulo: 'Las normas de la casa' },
    { id: 'firmas', titulo: 'Quién firma y qué hace la inteligencia artificial' },
    { id: 'pasos', titulo: 'Así se hace un artículo de LA ACCIÓN' },
    { id: 'fotos', titulo: 'Las fotos' },
    { id: 'encuestas', titulo: 'Las encuestas' },
    { id: 'errores', titulo: 'Si nos equivocamos' },
    { id: 'compromisos', titulo: 'A lo que nos comprometemos' },
  ];

  constructor() {
    inject(SeoService).set({
      title: 'Cómo trabajamos',
      description: `De dónde salen los datos de ${SITE_NAME}, quién firma cada texto, qué hace la inteligencia artificial y qué pasa cuando nos equivocamos.`,
      path: '/como-trabajamos',
      jsonLd: [
        {
          '@type': 'WebPage',
          '@id': absoluteUrl('/como-trabajamos'),
          url: absoluteUrl('/como-trabajamos'),
          name: `Cómo trabajamos — ${SITE_NAME}`,
          inLanguage: 'es-ES',
          isPartOf: { '@id': WEBSITE_ID },
          about: { '@id': ORG_ID },
        },
        organizationNode(),
        breadcrumbNode([
          { name: 'Portada', path: '/' },
          { name: 'Cómo trabajamos', path: '/como-trabajamos' },
        ]),
      ],
    });
  }
}
