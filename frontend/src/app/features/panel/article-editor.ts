import {
  ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, ElementRef, computed, inject, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminService } from '../../core/api/admin.service';
import { AiField, ArticleAdmin, ArticleRequest, ArticleStatus, Category, ImageInfo } from '../../core/api/models';
import { fieldErrors, errorMessage } from '../../core/util/load-state';
import { ArticleHtmlPipe } from '../../shared/ui/safe-html.pipe';
import { EmbedFacades } from '../../shared/ui/article-html';
import { AiAssist } from './shared/ai-assist';
import { FotoConCredito } from './shared/busca-foto';
import { FieldError } from './shared/field-error';
import { ImagePicker } from './shared/image-picker';
import { SLUG_PATTERN, fromLocalInput, parseTags, toLocalInput } from './shared/panel-util';
import { RichEditor } from './shared/rich-editor';

type PickerTarget = 'featured' | 'content' | null;

@Component({
  selector: 'app-article-editor',
  imports: [ReactiveFormsModule, RouterLink, RichEditor, ImagePicker, FieldError, ArticleHtmlPipe, EmbedFacades, AiAssist],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-editor.html',
  host: { '(document:keydown.escape)': 'onEscape($event)' },
})
export class ArticleEditor {
  private readonly admin = inject(AdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly editorRef = viewChild(RichEditor);
  private readonly aiAssist = viewChild(AiAssist);
  private readonly document = inject(DOCUMENT);
  private readonly bodyField = viewChild<ElementRef<HTMLElement>>('bodyField');
  /** Deja de seguir el tamaño visible de la pantalla (lo usa el modo ampliado). */
  private stopViewport: (() => void) | null = null;

  protected readonly id = signal<number | null>(null);
  protected readonly article = signal<ArticleAdmin | null>(null);
  protected readonly content = signal('');
  protected readonly contentDirty = signal(false);
  protected readonly categories = toSignal(this.admin.categories(), { initialValue: [] as Category[] });
  protected readonly picker = signal<PickerTarget>(null);
  protected readonly preview = signal(false);
  /** Editor del cuerpo a pantalla completa. */
  protected readonly expanded = signal(false);
  /** Asistente de redacción: si está disponible y sobre qué campo está abierto. */
  protected readonly aiEnabled = signal(false);
  protected readonly assistant = signal<AiField | null>(null);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string>>({});

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['', [Validators.maxLength(160), Validators.pattern(SLUG_PATTERN)]],
    dek: ['', Validators.maxLength(300)],
    summary: ['', [Validators.required, Validators.maxLength(600)]],
    categoryId: [0, Validators.min(1)],
    tags: [''],
    byline: ['', Validators.maxLength(120)],
    featured: [false],
    status: ['DRAFT' as ArticleStatus],
    publishedAt: [''],
    featuredImageId: [null as number | null],
    featuredImageUrl: [''],
    featuredImageAlt: ['', Validators.maxLength(250)],
    featuredImageCredit: ['', Validators.maxLength(200)],
    featuredImageCreditUrl: ['', [Validators.maxLength(500), Validators.pattern(/^\s*https:\/\/\S+\s*$/)]],
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly isNew = computed(() => this.id() === null);
  protected readonly tagCount = computed(() => parseTags(this.formValue().tags ?? '').length);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setExpanded(false));
    this.admin.aiStatus().subscribe({ next: (s) => this.aiEnabled.set(s.enabled), error: () => undefined });
    const notice = this.router.currentNavigation()?.extras.state?.['saved'];
    if (typeof notice === 'string') this.saved.set(notice);
    const raw = this.route.snapshot.paramMap.get('id');
    if (raw) {
      const id = Number(raw);
      this.id.set(id);
      this.admin.article(id).subscribe({
        next: (a) => this.fill(a),
        error: (e: unknown) => this.loadError.set(errorMessage(e)),
      });
    }
  }

  /** Para el guard de cambios sin guardar. */
  isDirty(): boolean {
    return !this.saving() && (this.form.dirty || this.contentDirty());
  }

  /**
   * Para el guard: el botón «atrás» del móvil cierra primero lo que esté abierto (asistente, selector de
   * imágenes, editor ampliado) en vez de salir del formulario.
   */
  handleBack(): boolean {
    if (this.assistant() !== null) {
      this.assistant.set(null);
      return true;
    }
    if (this.picker() !== null) {
      this.picker.set(null);
      return true;
    }
    if (this.expanded()) {
      this.setExpanded(false);
      return true;
    }
    return false;
  }

  /** Escape reduce el editor ampliado, salvo que venga de un diálogo (ese se cierra primero, él solo). */
  protected onEscape(event: Event): void {
    const target = event.target as Element | null;
    if (target?.closest?.('.modal, [role="dialog"]')) return;
    if (this.expanded() && this.assistant() === null && this.picker() === null) this.setExpanded(false);
  }

  protected setExpanded(on: boolean): void {
    if (this.expanded() === on) return;
    this.expanded.set(on);
    // Bloquea el scroll de la página de detrás mientras el editor ocupa la pantalla.
    this.document.documentElement.classList.toggle('editor-expanded', on);
    this.stopViewport?.();
    this.stopViewport = null;
    if (on) this.followViewport();
  }

  /**
   * Ajusta el editor ampliado a la parte visible de la pantalla. Con el teclado abierto esa parte encoge
   * (Chrome no redimensiona la página), así el texto que se escribe nunca queda tapado por el teclado.
   */
  private followViewport(): void {
    const vv = this.document.defaultView?.visualViewport;
    const el = this.bodyField()?.nativeElement;
    if (!vv || !el) return;
    const update = () => {
      el.style.setProperty('--vv-top', `${vv.offsetTop}px`);
      el.style.setProperty('--vv-height', `${vv.height}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    this.stopViewport = () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      el.style.removeProperty('--vv-top');
      el.style.removeProperty('--vv-height');
    };
  }

  /** Si el asistente de ese campo está minimizado (pensando o con respuesta), lo recupera en vez de empezar de cero. */
  protected openAssistant(field: AiField): void {
    if (this.assistant() === field) {
      this.aiAssist()?.restore();
      return;
    }
    this.assistant.set(field);
  }

  /** Aplica la propuesta del asistente al campo correspondiente. */
  protected applyAssistant(field: AiField | null, text: string): void {
    if (field === 'BODY') {
      this.editorRef()?.replaceContent(text);
    } else if (field === 'SUMMARY') {
      this.form.controls.summary.setValue(text);
      this.form.controls.summary.markAsDirty();
      this.form.controls.summary.markAsTouched();
    }
  }

  protected onContent(html: string): void {
    this.content.set(html);
    this.contentDirty.set(true);
  }

  protected openPicker(target: PickerTarget): void {
    this.picker.set(target);
  }

  protected onPicked(img: ImageInfo): void {
    if (this.picker() === 'featured') {
      // La descripción y el crédito eran de la foto anterior: con otra foto se escriben de nuevo.
      if (img.id !== this.form.controls.featuredImageId.value) this.removeFeatured();
      this.form.patchValue({ featuredImageId: img.id, featuredImageUrl: img.url });
      this.form.markAsDirty();
    } else {
      const alt = prompt('Texto alternativo de la imagen (qué se ve en ella):') ?? '';
      this.editorRef()?.insertImage(img.url, alt.trim());
    }
    this.picker.set(null);
  }

  /** Foto libre del buscador: llega con su pie (para retocarlo), su autor y su enlace. */
  protected onFound(foto: FotoConCredito): void {
    this.form.patchValue({
      featuredImageId: foto.imagen.id,
      featuredImageUrl: foto.imagen.url,
      featuredImageAlt: foto.pie,
      featuredImageCredit: foto.credito,
      featuredImageCreditUrl: foto.enlace,
    });
    this.form.markAsDirty();
    this.picker.set(null);
  }

  protected removeFeatured(): void {
    this.form.patchValue({
      featuredImageId: null,
      featuredImageUrl: '',
      featuredImageAlt: '',
      featuredImageCredit: '',
      featuredImageCreditUrl: '',
    });
    this.form.markAsDirty();
  }

  protected err(field: string): string | null {
    const server = this.serverErrors()[field];
    if (server) return server;
    const c = this.form.get(field);
    if (!c || !(c.touched || c.dirty) || !c.errors) return null;
    if (c.errors['required'] || c.errors['min']) return 'Obligatorio.';
    if (c.errors['maxlength']) return `Máximo ${c.errors['maxlength'].requiredLength} caracteres.`;
    if (c.errors['pattern']) {
      return field === 'slug' ? 'Solo minúsculas, números y guiones (p. ej. mi-articulo).' : 'El enlace tiene que empezar por https://';
    }
    return 'Valor no válido.';
  }

  protected save(statusOverride?: ArticleStatus): void {
    this.form.markAllAsTouched();
    this.error.set(null);
    this.saved.set(null);
    this.serverErrors.set({});
    const v = this.form.getRawValue();
    const status = statusOverride ?? v.status;
    const tags = parseTags(v.tags);
    const publishedAt = fromLocalInput(v.publishedAt);

    const problems: string[] = [];
    if (this.form.invalid) problems.push('Revisa los campos marcados.');
    if (!this.content().trim()) problems.push('El cuerpo del artículo está vacío.');
    if (tags.length > 10) problems.push('Máximo 10 etiquetas.');
    if (tags.some((t) => t.length > 40)) problems.push('Cada etiqueta puede tener como mucho 40 caracteres.');
    if (v.featuredImageId && !v.featuredImageAlt.trim()) problems.push('La imagen principal necesita un texto alternativo.');
    if (v.featuredImageId && v.featuredImageCreditUrl.trim() && !v.featuredImageCredit.trim()) {
      problems.push('Además del enlace, escribe quién hizo la foto y con qué licencia.');
    }
    if (status === 'SCHEDULED' && (!publishedAt || new Date(publishedAt) <= new Date())) {
      problems.push('Para programar, indica una fecha de publicación futura.');
    }
    if (problems.length) {
      this.error.set(problems.join(' '));
      return;
    }

    const body: ArticleRequest = {
      title: v.title.trim(),
      slug: v.slug.trim() || null,
      dek: v.dek.trim() || null,
      summary: v.summary.trim(),
      contentHtml: this.content(),
      status,
      publishedAt,
      categoryId: v.categoryId,
      tags,
      featuredImageId: v.featuredImageId,
      featuredImageAlt: v.featuredImageId ? v.featuredImageAlt.trim() : null,
      featuredImageCredit: v.featuredImageId ? v.featuredImageCredit.trim() || null : null,
      featuredImageCreditUrl: v.featuredImageId ? v.featuredImageCreditUrl.trim() || null : null,
      byline: v.byline.trim() || null,
      featured: v.featured,
    };
    this.saving.set(true);
    const id = this.id();
    const request = id === null ? this.admin.createArticle(body) : this.admin.updateArticle(id, body);
    request.subscribe({
      next: (a) => {
        this.saving.set(false);
        this.fill(a);
        this.saved.set(a.status === 'PUBLISHED' ? 'Guardado y publicado.' : a.status === 'SCHEDULED' ? 'Guardado y programado.' : 'Borrador guardado.');
        if (id === null) void this.router.navigate(['/panel/articulos', a.id], { replaceUrl: true, state: { saved: this.saved() } });
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.serverErrors.set(fieldErrors(e));
        this.error.set(errorMessage(e));
      },
    });
  }

  private fill(a: ArticleAdmin): void {
    this.id.set(a.id);
    this.article.set(a);
    this.form.reset({
      title: a.title,
      slug: a.slug,
      dek: a.dek ?? '',
      summary: a.summary,
      categoryId: a.categoryId,
      tags: a.tags.join(', '),
      byline: a.byline ?? '',
      featured: a.featured,
      status: a.status,
      publishedAt: toLocalInput(a.publishedAt),
      featuredImageId: a.featuredImageId,
      featuredImageUrl: a.featuredImageUrl ?? '',
      featuredImageAlt: a.featuredImageAlt ?? '',
      featuredImageCredit: a.featuredImageCredit ?? '',
      featuredImageCreditUrl: a.featuredImageCreditUrl ?? '',
    });
    this.content.set(a.contentHtml);
    this.contentDirty.set(false);
    this.editorRef()?.setContent(a.contentHtml);
  }
}
