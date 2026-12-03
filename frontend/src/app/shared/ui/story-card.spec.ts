import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ArticleSummary } from '../../core/api/models';
import { StoryCard } from './story-card';

describe('tarjeta de artículo', () => {
  it('firma con el nombre del autor', async () => {
    TestBed.configureTestingModule({ imports: [StoryCard], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(StoryCard);
    const article: ArticleSummary = {
      slug: 'cuanto-pesa-tu-voto', title: '¿Cuánto pesa tu voto?', dek: null, summary: 'Resumen', category: { name: 'La Acción', slug: 'la-accion' },
      author: 'Ramón Ángel Nnar Okomo', imageUrl: null, imageAlt: null, imageWidth: null, imageHeight: null, readingMinutes: 4,
      publishedAt: '2026-11-24T20:25:33Z', featured: false,
    };
    fixture.componentRef.setInput('article', article);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.story-meta')!.textContent).toContain('Por Ramón Ángel Nnar Okomo');
  });
});
