import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminService } from '../../../core/api/admin.service';
import { ImageInfo } from '../../../core/api/models';
import { FotoLibre, buscaFotos, creditoDe, pieDe, preparaFoto } from '../../../core/util/commons';
import { errorMessage } from '../../../core/util/load-state';

/** Una foto libre ya subida a la biblioteca, con lo que hay que escribir debajo. */
export interface FotoConCredito {
  imagen: ImageInfo;
  pie: string;
  credito: string;
  enlace: string;
}

/** Buscador de fotos libres dentro del selector de imágenes: buscar, encuadrar y usar. */
@Component({
  selector: 'app-busca-foto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    form {
      display: flex;
      gap: 8px;
    }
    input[type='search'] {
      flex: 1;
      min-width: 0;
      padding: 10px 12px;
      border: 1px solid rgba(32, 32, 30, 0.35);
      background: #fff;
      font: 16px var(--sans);
    }
    .image-tile img {
      aspect-ratio: 3 / 2;
    }
    .image-tile span {
      padding: 5px 7px 7px;
      font-size: 12px;
      line-height: 1.3;
      text-align: left;
    }
    .encuadre {
      display: grid;
      gap: 10px;
      max-width: 620px;
    }
    .encuadre img {
      width: 100%;
      aspect-ratio: 3 / 2;
      object-fit: cover;
    }
    .encuadre label {
      display: grid;
      gap: 4px;
      font: 600 14px var(--sans);
    }
    p {
      margin: 0;
    }
  `,
  template: `
    <form role="search" (submit)="busca($event, campo.value)">
      <input #campo type="search" aria-label="Buscar una foto libre en Wikimedia Commons" placeholder="Feijóo, Congreso, sequía…" autocomplete="off" />
      <button class="btn btn--primary" type="submit" [disabled]="buscando()">{{ buscando() ? 'Buscando…' : 'Buscar foto libre' }}</button>
    </form>
    @if (error()) {
      <p class="form-error" role="alert">{{ error() }}</p>
    }
    @if (elegida(); as f) {
      <div class="encuadre">
        <img [src]="f.grande" alt="" [style.object-position]="encuadre() + '% ' + encuadre() + '%'" />
        <label>
          Encuadre
          <input type="range" min="0" max="100" [value]="encuadre()" (input)="mueve($event)" />
        </label>
        <p class="muted">
          Foto: {{ credito() }}. El autor y la licencia se escriben solos. El pie viene de la ficha de la foto y puede estar en
          otro idioma: repásalo antes de guardar.
        </p>
        <div class="row">
          <button class="btn btn--primary" type="button" [disabled]="subiendo()" (click)="usa(f)">{{ subiendo() ? 'Subiendo…' : 'Usar esta foto' }}</button>
          <button class="link-btn" type="button" (click)="elegida.set(null)">Ver las demás</button>
        </div>
      </div>
    } @else if (fotos(); as lista) {
      <div class="image-grid image-grid--large">
        @for (f of lista; track f.ficha) {
          <button type="button" class="image-tile" [title]="f.titulo" (click)="elige(f)">
            <img [src]="f.mini" [alt]="f.titulo" loading="lazy" />
            <span>{{ f.fecha.slice(0, 4) || 'Sin fecha' }}, {{ f.autor }}, {{ f.licencia }}</span>
          </button>
        } @empty {
          <p class="muted">No hay fotos libres con esas palabras. Prueba con el nombre completo o con otras.</p>
        }
      </div>
      @if (lista.length) {
        <p class="muted">Con personas: cargos públicos o gente conocida, y en noticias que hablen de ellos.</p>
      }
    }
  `,
})
export class BuscaFoto {
  private readonly admin = inject(AdminService);
  readonly usada = output<FotoConCredito>();

  /** null: todavía no se ha buscado nada. */
  readonly fotos = signal<FotoLibre[] | null>(null);
  protected readonly elegida = signal<FotoLibre | null>(null);
  protected readonly encuadre = signal(50);
  protected readonly buscando = signal(false);
  protected readonly subiendo = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly credito = computed(() => {
    const f = this.elegida();
    return f ? creditoDe(f) : '';
  });

  protected async busca(evento: Event, texto: string): Promise<void> {
    evento.preventDefault();
    evento.stopPropagation();
    if (!texto.trim() || this.buscando()) return;
    this.buscando.set(true);
    this.error.set(null);
    this.elegida.set(null);
    try {
      this.fotos.set(await buscaFotos(texto.trim()));
    } catch (e) {
      this.error.set(this.mensaje(e, 'No se ha podido buscar en Wikimedia Commons. Prueba en un momento.'));
    } finally {
      this.buscando.set(false);
    }
  }

  protected elige(f: FotoLibre): void {
    // En una foto vertical la cara suele estar arriba; en una apaisada, en el centro.
    this.encuadre.set(f.alto > f.ancho / 1.5 ? 20 : 50);
    this.error.set(null);
    this.elegida.set(f);
  }

  protected mueve(evento: Event): void {
    this.encuadre.set(Number((evento.target as HTMLInputElement).value));
  }

  protected async usa(f: FotoLibre): Promise<void> {
    this.subiendo.set(true);
    this.error.set(null);
    try {
      const imagen = await firstValueFrom(this.admin.uploadImage(await preparaFoto(f, this.encuadre())));
      this.usada.emit({ imagen, pie: pieDe(f), credito: creditoDe(f), enlace: f.ficha });
    } catch (e) {
      this.error.set(this.mensaje(e, 'No se ha podido subir la foto. Prueba otra vez o elige otra.'));
    } finally {
      this.subiendo.set(false);
    }
  }

  /** Los avisos propios ya vienen en claro; los del navegador («Failed to fetch») se cambian por el de repuesto. */
  private mensaje(e: unknown, repuesto: string): string {
    if (e instanceof TypeError) return repuesto;
    return e instanceof Error && !('status' in e) ? e.message : errorMessage(e);
  }
}
