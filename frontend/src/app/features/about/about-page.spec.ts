import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ContentService } from '../../core/api/content.service';
import { AboutPage } from './about-page';

const articulo = (author: string, n: number) => ({ slug: `${author.slice(0, 3).toLowerCase()}-${n}`, title: `Artículo ${n}`, author, publishedAt: '2026-12-20T10:00:00Z' });

async function monta(articles: () => unknown) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ContentService, useValue: { articles } }] });
  const f = TestBed.createComponent(AboutPage);
  await f.whenStable();
  return f.nativeElement as HTMLElement;
}

describe('Quiénes somos', () => {
  it('enseña lo último de cada editor, y solo lo suyo', async () => {
    const content = [
      ...[1, 2, 3, 4].map((n) => articulo('Ramón Ángel Nnar Okomo', n)),
      articulo('LA ACCIÓN', 5),
      articulo('Arturo Allepuz Conesa', 6),
    ];
    const el = await monta(() => of({ content }));
    const de = (id: string) => [...el.querySelectorAll(`#${id} li a`)].map((a) => a.textContent);
    expect(de('ramon-angel-nnar-okomo')).toEqual(['Artículo 1', 'Artículo 2', 'Artículo 3']);
    expect(de('arturo-allepuz-conesa')).toEqual(['Artículo 6']);
    expect(de('alberto-marin-burguillo')).toEqual([]);
  });

  it('si la API no responde, la página sale igual', async () => {
    const el = await monta(() => throwError(() => new Error('caída')));
    expect(el.querySelectorAll('.editor h3').length).toBe(3);
    expect(el.querySelector('#dinero')).not.toBeNull();
  });
});
