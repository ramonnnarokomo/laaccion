import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ContentService } from '../../core/api/content.service';
import { ArticleSummary } from '../../core/api/models';
import { SITE_NAME, SeoService, absoluteUrl } from '../../core/seo/seo.service';
import { CONTACT_EMAIL, EDITORS, ORG_ID, WEBSITE_ID, breadcrumbNode, findEditor, organizationNode } from '../../core/seo/site-data';
import { FechaPipe } from '../../core/util/fecha.pipe';
import { TipografiaPipe } from '../../core/util/tipografia.pipe';
import { headlineScale } from '../../shared/ui/headline-fit';

/** Cuántos artículos de cada editor se enseñan. */
const POR_EDITOR = 3;

/**
 * Quiénes somos: qué es LA ACCIÓN, qué defiende, de qué vive y quién la hace. Es la página que Google y los buscadores con IA
 * consultan para saber quién está detrás de un medio (la "E" de E-E-A-T).
 * Se pinta en el servidor en cada visita: así lo último de cada editor está al día. Si la API falla, sale sin esa parte.
 */
@Component({
  selector: 'app-about-page',
  imports: [RouterLink, FechaPipe, TipografiaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './about-page.scss',
  templateUrl: './about-page.html',
})
export class AboutPage {
  protected readonly editors = EDITORS;
  protected readonly email = CONTACT_EMAIL;
  protected readonly escala = headlineScale;

  protected readonly secciones = [
    { nombre: 'La Acción', ruta: '/seccion/la-accion', que: 'La actualidad política y las ideas que hay detrás.' },
    { nombre: 'La Mónada', ruta: '/seccion/la-monada', que: 'Ensayos, para leer con calma.' },
    { nombre: 'La Asociación', ruta: '/seccion/la-asociacion', que: 'Cultura y sociedad, con datos.' },
    { nombre: 'La Comunidad', ruta: '/seccion/la-comunidad', que: 'Lo que escriben los lectores.' },
    { nombre: 'Encuestas', ruta: '/encuestas', que: 'Preguntas abiertas. Votas sin registrarte y ves qué sale.' },
    { nombre: 'El Tablón', ruta: '/tablon', que: 'Convocatorias, encuentros, lecturas y propuestas.' },
  ];

  private readonly articulos = toSignal(
    inject(ContentService)
      .articles({ size: 50 })
      .pipe(
        map((page) => page.content),
        catchError(() => of<ArticleSummary[]>([])),
      ),
    { initialValue: [] },
  );
  protected readonly editores = computed(() =>
    EDITORS.map((e) => ({ ...e, ultimos: this.articulos().filter((a) => findEditor(a.author) === e).slice(0, POR_EDITOR) })),
  );

  constructor() {
    inject(SeoService).set({
      title: 'Quiénes somos',
      description: `Qué es ${SITE_NAME}, qué defiende, de qué vive y quién la hace: un periódico independiente de pensamiento, cultura y democracia.`,
      path: '/quienes-somos',
      jsonLd: [
        {
          '@type': 'AboutPage',
          '@id': absoluteUrl('/quienes-somos'),
          url: absoluteUrl('/quienes-somos'),
          name: `Quiénes somos — ${SITE_NAME}`,
          inLanguage: 'es-ES',
          isPartOf: { '@id': WEBSITE_ID },
          about: { '@id': ORG_ID },
          mainEntity: { '@id': ORG_ID },
        },
        organizationNode(),
        ...EDITORS.map((e) => ({
          '@type': 'Person',
          '@id': absoluteUrl(`/quienes-somos#${e.id}`),
          name: e.name,
          url: absoluteUrl(`/quienes-somos#${e.id}`),
          jobTitle: 'Editor',
          worksFor: { '@id': ORG_ID },
        })),
        breadcrumbNode([
          { name: 'Portada', path: '/' },
          { name: 'Quiénes somos', path: '/quienes-somos' },
        ]),
      ],
    });
  }
}
