import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, input,
  output, signal, viewChild,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { AdminService } from '../../../core/api/admin.service';
import { AiAssistResponse, AiField, AiMode } from '../../../core/api/models';
import { errorMessage } from '../../../core/util/load-state';
import { ArticleHtmlPipe } from '../../../shared/ui/safe-html.pipe';

/**
 * Asistente de redacción con IA para el cuerpo o el resumen. Puede revisar el texto (lista de sugerencias)
 * o proponer una versión mejorada, que solo se aplica si el editor pulsa «Aplicar».
 *
 * Mientras piensa (o con una respuesta sin aplicar), pinchar fuera no lo cierra: lo minimiza a una
 * pastilla en la esquina con el spinner, para seguir editando. Al pinchar en la pastilla vuelve a abrirse.
 * Solo ✕ cancela la petición y descarta lo hecho.
 */
@Component({
  selector: 'app-ai-assist',
  imports: [ArticleHtmlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerdown)': 'onDocumentPointer($event)' },
  // Estilos propios del modo minimizado; el resto del diálogo usa los del panel (panel.scss).
  styles: `
    /* Con el asistente trabajando, el fondo deja pasar los clics: pinchar fuera minimiza el asistente. */
    .modal-backdrop--passive {
      pointer-events: none;
      background: rgba(20, 18, 15, 0.3);
    }
    .ai-head-tools {
      display: flex;
      align-items: center;
      gap: 14px;
      .link-btn {
        font-size: 16px;
        line-height: 1;
        padding: 4px;
      }
    }
    .ai-hint {
      margin: 0;
      font-size: 14px;
    }
    .ai-warning {
      margin: 0;
      padding: 10px 14px;
      border-left: 3px solid var(--burgundy);
      background: rgba(121, 47, 54, 0.07);
      font: 14px/1.5 var(--sans);
    }
    /* Pastilla del asistente minimizado, en la esquina inferior derecha. */
    .ai-dock {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 102;
      display: flex;
      align-items: stretch;
      max-width: calc(100vw - 24px);
      background: var(--ink);
      color: var(--paper);
      border-radius: 999px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
      overflow: hidden;
      button {
        background: none;
        border: 0;
        color: inherit;
        cursor: pointer;
        min-height: 46px;
        &:hover {
          background: rgba(250, 247, 241, 0.1);
        }
        &:focus-visible {
          outline: 2px solid var(--gold);
          outline-offset: -4px;
        }
      }
      .ai-spinner {
        width: 18px;
        height: 18px;
        border-color: rgba(165, 140, 97, 0.35);
        border-top-color: var(--gold);
      }
    }
    .ai-dock__open {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      padding: 0 14px 0 18px;
      font: 600 14px var(--sans);
      text-align: left;
    }
    .ai-dock__text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ai-dock .ai-dock__close {
      flex: none;
      width: 46px;
      border-left: 1px solid rgba(250, 247, 241, 0.2);
      font-size: 15px;
    }
    .ai-dock__icon {
      flex: none;
      width: 20px;
      height: 20px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ai-dock__icon--text {
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: var(--paper);
      color: var(--burgundy);
      font: 800 13px var(--sans);
    }
    .ai-dock--ready,
    .ai-dock--error {
      background: var(--burgundy);
      animation: ai-dock-pop 0.45s ease-out;
    }
    @keyframes ai-dock-pop {
      0% {
        transform: scale(1);
      }
      40% {
        transform: scale(1.08);
      }
      100% {
        transform: scale(1);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ai-dock--ready,
      .ai-dock--error {
        animation: none;
      }
    }
    @media (max-width: 760px) {
      /* Por encima de la barra de guardar del móvil. */
      .ai-dock {
        right: 12px;
        bottom: calc(78px + env(safe-area-inset-bottom));
      }
    }
  `,
  template: `
    @if (field(); as f) {
      @if (!minimized()) {
        <!-- Con trabajo en curso el fondo deja pasar los clics: lo que pinches fuera funciona y el asistente se minimiza. -->
        <div class="modal-backdrop" [class.modal-backdrop--passive]="keepable()" (click)="close()"></div>
        <div
          class="modal ai-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-title"
          #dialog
          tabindex="-1"
          (keydown.escape)="onEscape($event)"
        >
          <header class="modal-head">
            <h2 id="ai-title">Asistente de redacción · {{ label(f) }}</h2>
            <div class="ai-head-tools">
              @if (keepable()) {
                <button type="button" class="link-btn" (click)="minimize(true)" title="Minimizar" aria-label="Minimizar el asistente">—</button>
              }
              <button type="button" class="link-btn" (click)="close()" [attr.aria-label]="loading() ? 'Cancelar y cerrar' : 'Cerrar'">✕</button>
            </div>
          </header>

          @if (loading()) {
            <div class="ai-loading" role="status">
              <span class="ai-spinner" aria-hidden="true"></span>
              <span>Leyendo y pensando… puede tardar unos segundos.</span>
            </div>
            <p class="muted ai-hint">Puedes seguir editando mientras tanto: pincha fuera y el asistente se queda en una esquina.</p>
          } @else if (result(); as r) {
            @if (mode() === 'REVIEW') {
              <div class="ai-suggestions">{{ r.result }}</div>
              @if (textChanged()) {
                <p class="ai-warning" role="note">Has cambiado el texto mientras la IA lo revisaba: estas sugerencias son sobre la versión anterior.</p>
              }
              <div class="row">
                <button class="btn btn--primary" type="button" (click)="run('REWRITE')">Proponer una versión mejorada</button>
                <button class="btn" type="button" (click)="reset()">Volver</button>
              </div>
            } @else {
              <p class="muted">Esto es una propuesta: revísala antes de aplicarla, la IA puede equivocarse.</p>
              @if (r.format === 'html') {
                <div class="ai-proposal prose" [innerHTML]="r.result | articleHtml"></div>
              } @else {
                <div class="ai-proposal ai-proposal--text">{{ r.result }}</div>
                @if (f === 'SUMMARY') {
                  <p class="muted">{{ r.result.length }}/600 caracteres</p>
                }
              }
              @if (textChanged()) {
                <p class="ai-warning" role="note">
                  Has cambiado el texto mientras la IA trabajaba y esta propuesta parte de la versión anterior.
                  Si la aplicas, perderás esos cambios{{ f === 'BODY' ? ' (puedes deshacerlo con ↶)' : '' }}.
                </p>
              }
              <div class="row">
                <button class="btn btn--primary" type="button" (click)="apply(r.result)">Aplicar</button>
                <button class="btn" type="button" (click)="reset()">Descartar</button>
              </div>
              @if (f === 'BODY') {
                <p class="muted">Si la aplicas y no te convence, la deshaces con ↶ en la barra del editor.</p>
              }
            }
          } @else {
            <p class="muted">
              La IA lee lo que has escrito y te ayuda a mejorarlo: claridad, estructura, estilo y dónde hace falta una
              fuente. No inventa datos y no cambia nada sin que lo apliques tú.
            </p>
            <div class="ai-actions">
              <button class="btn btn--primary" type="button" (click)="run('REVIEW')">Revisar y sugerir mejoras</button>
              <button class="btn" type="button" (click)="run('REWRITE')">Proponer una versión mejorada</button>
            </div>
          }
          @if (error()) {
            <p class="form-error" role="alert">{{ error() }}</p>
          }
        </div>
      } @else {
        <div
          class="ai-dock"
          [class.ai-dock--ready]="!loading() && !!result()"
          [class.ai-dock--error]="!loading() && !result() && !!error()"
        >
          <button type="button" class="ai-dock__open" #dockButton (click)="restore()">
            @if (loading()) {
              <span class="ai-spinner" aria-hidden="true"></span>
            } @else if (result()) {
              <svg class="ai-dock__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            } @else {
              <span class="ai-dock__icon ai-dock__icon--text" aria-hidden="true">!</span>
            }
            <span class="ai-dock__text" role="status" aria-live="polite">{{ dockText() }}</span>
          </button>
          <button
            type="button"
            class="ai-dock__close"
            (click)="close()"
            [attr.aria-label]="loading() ? 'Cancelar y cerrar el asistente' : 'Cerrar el asistente'"
          >✕</button>
        </div>
      }
    }
  `,
})
export class AiAssist {
  private readonly admin = inject(AdminService);
  private readonly injector = inject(Injector);

  /** Campo sobre el que se trabaja; null = cerrado. */
  readonly field = input<AiField | null>(null);
  /** Texto actual (HTML si es el cuerpo). Se lee al pulsar un botón. */
  readonly text = input('');
  readonly title = input('');
  /** Cuerpo del artículo, como contexto al trabajar el resumen. */
  readonly context = input('');
  readonly applied = output<string>();
  readonly closed = output<void>();

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly dockButton = viewChild<ElementRef<HTMLElement>>('dockButton');
  protected readonly mode = signal<AiMode>('REVIEW');
  protected readonly loading = signal(false);
  protected readonly result = signal<AiAssistResponse | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Minimizado en la esquina: la petición sigue viva y la respuesta se guarda. */
  protected readonly minimized = signal(false);
  /** Texto que se envió a la IA, para avisar si el editor lo ha cambiado mientras tanto. */
  private readonly sentText = signal('');
  private request: Subscription | null = null;

  /** Hay algo que perder si se cerrara: una petición en marcha o una respuesta sin aplicar. */
  protected readonly keepable = computed(() => this.loading() || this.result() !== null);
  protected readonly textChanged = computed(() => this.result() !== null && this.text() !== this.sentText());
  protected readonly dockText = computed(() => {
    const what = this.label(this.field());
    if (this.loading()) return `La IA está pensando · ${what}`;
    if (this.result()) return this.mode() === 'REVIEW' ? `Sugerencias listas · ${what}` : `Propuesta lista · ${what}`;
    if (this.error()) return 'La IA ha fallado · Ver';
    return `Asistente · ${what}`;
  });

  constructor() {
    // Cada vez que se abre, empieza de cero y recibe el foco.
    effect(() => {
      if (this.field()) {
        this.reset();
        this.minimized.set(false);
        queueMicrotask(() => this.dialog()?.nativeElement.focus());
      } else {
        this.cancel();
        this.minimized.set(false);
      }
    });
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  /** Vuelve a abrir el asistente minimizado (desde la pastilla o desde el botón del editor). */
  restore(): void {
    if (!this.field() || !this.minimized()) return;
    this.minimized.set(false);
    afterNextRender(() => this.dialog()?.nativeElement.focus(), { injector: this.injector });
  }

  protected label(field: AiField | null): string {
    return field === 'SUMMARY' ? 'Resumen' : 'Cuerpo';
  }

  protected run(mode: AiMode): void {
    const field = this.field();
    if (!field || this.loading()) return;
    this.cancel();
    const text = this.text();
    this.mode.set(mode);
    this.sentText.set(text);
    this.result.set(null);
    this.error.set(null);
    this.loading.set(true);
    this.request = this.admin
      .aiAssist({
        field,
        mode,
        text,
        title: this.title() || undefined,
        context: field === 'SUMMARY' ? this.context() || undefined : undefined,
      })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.error.set(errorMessage(e));
          this.loading.set(false);
        },
      });
  }

  /**
   * Un clic fuera del diálogo con trabajo en curso lo minimiza; el clic sigue su camino (el fondo no lo
   * captura), así que lo pinchado funciona a la primera.
   */
  protected onDocumentPointer(event: Event): void {
    if (!this.field() || this.minimized() || !this.keepable()) return;
    const dialog = this.dialog()?.nativeElement;
    const target = event.target;
    if (dialog && target instanceof Node && dialog.contains(target)) return;
    this.minimize(false);
  }

  /** `moveFocus`: llevar el foco a la pastilla (al minimizar con teclado o con el botón). */
  protected minimize(moveFocus: boolean): void {
    this.minimized.set(true);
    if (moveFocus) {
      afterNextRender(() => this.dockButton()?.nativeElement.focus(), { injector: this.injector });
    }
  }

  protected apply(text: string): void {
    this.applied.emit(text);
    this.closed.emit();
  }

  protected reset(): void {
    this.cancel();
    this.result.set(null);
    this.error.set(null);
    this.loading.set(false);
  }

  /**
   * Escape no debe llegar a la página (reduciría el editor ampliado). Con trabajo en curso minimiza;
   * si no, cierra.
   */
  protected onEscape(event: Event): void {
    event.stopPropagation();
    if (this.keepable()) {
      this.minimize(true);
    } else {
      this.close();
    }
  }

  protected close(): void {
    this.cancel();
    this.closed.emit();
  }

  private cancel(): void {
    this.request?.unsubscribe();
    this.request = null;
  }
}
