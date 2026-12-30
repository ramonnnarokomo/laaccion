import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArticleSummary } from '../../core/api/models';
import { FechaPipe } from '../../core/util/fecha.pipe';
import { TipografiaPipe } from '../../core/util/tipografia.pipe';
import { headlineScale, longestWordEm } from './headline-fit';

/** Tarjeta de artículo de los listados (portada, secciones, etiquetas, relacionados). */
@Component({
  selector: 'app-story-card',
  imports: [RouterLink, FechaPipe, TipografiaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .thumb {
      display: block;
      aspect-ratio: 3 / 2;
      overflow: hidden;
      margin-bottom: 14px;
      background: var(--cream);
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }
    h2,
    h3 {
      font-size: min(calc(26px * var(--escala, 1)), calc(100cqi / var(--word-em, 1)));
      line-height: 1.05;
      margin: 0 0 9px;
      a:hover {
        color: var(--burgundy);
      }
    }
    .entradilla {
      font-size: 17px;
      line-height: 1.45;
      margin: 0 0 11px;
    }
    .story-meta {
      margin: 0;
    }
    /* Sin imagen en escritorio (p. ej. la fila bajo el destacado), pero sí en móvil. */
    .thumb.mobile-only {
      display: none;
    }
    /* Móvil: miniatura a la derecha y el texto la rodea, como en una columna de periódico. */
    @media (max-width: 620px) {
      .story.has-thumb {
        display: flow-root;
      }
      .story.has-thumb .thumb {
        display: block;
        float: right;
        width: 112px;
        aspect-ratio: 1;
        margin: 4px 0 8px 16px;
      }
      /* El titular se queda en su columna aunque sea más alto que la miniatura. */
      .story.has-thumb :is(h2, h3) {
        display: flow-root;
      }
      h2,
      h3 {
        font-size: min(calc(23px * var(--escala, 1)), calc((100cqi - 128px) / var(--word-em, 1)));
      }
    }
  `,
  template: `
    @let a = article();
    <article class="story" [class.has-thumb]="!!a.imageUrl" [style.--word-em]="wordEm(a.title)" [style.--escala]="escala(a.title)">
      @if (a.imageUrl) {
        <a
          class="thumb"
          [class.mobile-only]="!showImage()"
          [routerLink]="['/articulo', a.slug]"
          tabindex="-1"
          aria-hidden="true"
        >
          <img [src]="a.imageUrl" [attr.width]="a.imageWidth" [attr.height]="a.imageHeight" [attr.alt]="a.imageAlt || ''" loading="lazy" decoding="async" />
        </a>
      }
      @if (level() === 2) {
        <h2><a [routerLink]="['/articulo', a.slug]">{{ a.title | tipografia }}</a></h2>
      } @else {
        <h3><a [routerLink]="['/articulo', a.slug]">{{ a.title | tipografia }}</a></h3>
      }
      <p class="entradilla">{{ a.dek || a.summary | tipografia }}</p>
      <p class="story-meta firma">
        <span class="autor">Por {{ a.author }}</span>
        @if (showSection()) {
          <a class="en-seccion" [routerLink]="['/seccion', a.category.slug]">{{ a.category.name }}</a
          >,
        }
        <time [attr.datetime]="a.publishedAt">{{ a.publishedAt | fecha }}</time>
      </p>
    </article>
  `,
})
export class StoryCard {
  protected readonly wordEm = longestWordEm;
  protected readonly escala = headlineScale;
  readonly article = input.required<ArticleSummary>();
  readonly showImage = input(true);
  /** Nivel del titular: 2 en las páginas donde las tarjetas van justo debajo del título (no saltar de h1 a h3). */
  readonly level = input<2 | 3>(3);
  /** Decir de qué sección es. Dentro de una sección no hace falta. */
  readonly showSection = input(true);
}
