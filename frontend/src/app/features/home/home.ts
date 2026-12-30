import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ArticleSummary } from '../../core/api/models';
import { ContentService } from '../../core/api/content.service';
import { SeoService, SITE_NAME } from '../../core/seo/seo.service';
import { organizationNode, websiteNode } from '../../core/seo/site-data';
import { FechaPipe } from '../../core/util/fecha.pipe';
import { TipografiaPipe } from '../../core/util/tipografia.pipe';
import { toLoadState } from '../../core/util/load-state';
import { headlineLines, headlineScale, longestWordEm } from '../../shared/ui/headline-fit';
import { EncuestaAbierta } from '../../shared/ui/encuesta-abierta';
import { EscribeTu } from '../../shared/ui/escribe-tu';
import { StoryCard } from '../../shared/ui/story-card';

/** Artículos de la portada. Los que vienen detrás son los candidatos a acompañar al que abre. */
const EN_PORTADA = 14;
const PEDIDOS = 30;

export interface Portada {
  lead: ArticleSummary | null;
  /** Titulares para el hueco que queda junto al que abre cuando su resumen es corto. */
  extras: ArticleSummary[];
  side: ArticleSummary | null;
  grid: ArticleSummary[];
  more: ArticleSummary[];
}

/** Portada: el destacado más reciente abre; si no hay destacados, el último publicado. */
export function repartePortada(articulos: ArticleSummary[]): Portada {
  const list = articulos.slice(0, EN_PORTADA);
  if (!list.length) return { lead: null, extras: [], side: null, grid: [], more: [] };
  const leadIndex = Math.max(0, list.findIndex((a) => a.featured));
  const [lead] = list.splice(leadIndex, 1);
  const side = list.shift() ?? null;
  return { lead, extras: elegirExtras(lead, articulos.slice(EN_PORTADA)), side, grid: list.slice(0, 3), more: list.slice(3) };
}

/**
 * Solo artículos que ya no salen en la portada: así nada se repite, y si no caben tampoco falta nada. Primero los que
 * firma alguien, que aguantan mejor el paso de los días que una noticia de la redacción, y entre ellos los de la misma
 * sección. El titular tiene que caber en dos líneas de su columna (260 px con letra de 20): ver .extras en home.scss.
 */
function elegirExtras(lead: ArticleSummary, resto: ArticleSummary[]): ArticleSummary[] {
  const puntos = (a: ArticleSummary) => (a.author !== SITE_NAME ? 2 : 0) + (a.category.slug === lead.category.slug ? 1 : 0);
  return resto
    .filter((a) => headlineLines(a.title, 13) <= 2)
    .sort((a, b) => puntos(b) - puntos(a))
    .slice(0, 3);
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, FechaPipe, TipografiaPipe, StoryCard, EncuestaAbierta, EscribeTu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home.scss',
  templateUrl: './home.html',
})
export class Home {
  private readonly content = inject(ContentService);
  private readonly seo = inject(SeoService);
  protected readonly wordEm = longestWordEm;
  protected readonly escala = headlineScale;

  constructor() {
    this.seo.set({
      path: '/',
      description:
        'Periódico independiente de pensamiento, cultura y democracia: análisis político, ideas y debate sobre la Democracia Formal en España.',
      jsonLd: [organizationNode(), websiteNode()],
    });
  }

  protected readonly state = toSignal(toLoadState(this.content.articles({ size: PEDIDOS })), {
    requireSync: true,
  });

  protected readonly layout = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? repartePortada(s.data.content) : null;
  });
  /** La foto que abre puede crecer hasta perder un tercio por los lados. Sin medidas guardadas, no hay límite que calcular. */
  protected readonly proporcion = (a: ArticleSummary) =>
    a.imageWidth && a.imageHeight ? a.imageWidth / a.imageHeight : null;
}
