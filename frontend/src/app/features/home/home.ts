import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ArticleSummary } from '../../core/api/models';
import { ContentService } from '../../core/api/content.service';
import { SeoService } from '../../core/seo/seo.service';
import { organizationNode, websiteNode } from '../../core/seo/site-data';
import { FechaPipe } from '../../core/util/fecha.pipe';
import { TipografiaPipe } from '../../core/util/tipografia.pipe';
import { toLoadState } from '../../core/util/load-state';
import { headlineScale, longestWordEm } from '../../shared/ui/headline-fit';
import { EncuestaAbierta } from '../../shared/ui/encuesta-abierta';
import { StoryCard } from '../../shared/ui/story-card';

@Component({
  selector: 'app-home',
  imports: [RouterLink, FechaPipe, TipografiaPipe, StoryCard, EncuestaAbierta],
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

  protected readonly state = toSignal(toLoadState(this.content.articles({ size: 14 })), {
    requireSync: true,
  });

  /** Portada: el destacado más reciente abre; si no hay destacados, el último publicado. */
  protected readonly layout = computed(() => {
    const s = this.state();
    if (s.status !== 'ok') return null;
    const list = [...s.data.content];
    if (!list.length) return { lead: null, side: null, grid: [] as ArticleSummary[], more: [] as ArticleSummary[] };
    const leadIndex = Math.max(0, list.findIndex((a) => a.featured));
    const [lead] = list.splice(leadIndex, 1);
    const side = list.shift() ?? null;
    return { lead, side, grid: list.slice(0, 3), more: list.slice(3) };
  });
}
