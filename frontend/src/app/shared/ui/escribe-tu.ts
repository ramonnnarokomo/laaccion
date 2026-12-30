import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CONTACT_EMAIL } from '../../core/seo/site-data';
import { Carta } from '../../core/util/correo';
import { formatFecha } from '../../core/util/fecha.pipe';
import { AbrirCorreo } from './abrir-correo';

const MAX_TITULAR = 110;

/** Titulares de ejemplo para quien se queda en blanco. El último, a propósito. */
const IDEAS = [
  'Lo que nadie cuenta de mi barrio',
  'Trabajo y no me llega para un piso',
  'Mi pueblo se ha quedado sin médico',
  'Lo que vi en mi primer año de profesor',
  'No estoy de acuerdo con LA ACCIÓN',
];

/** El correo para mandar un texto a La Comunidad, con el titular y la firma ya puestos. */
export function cartaComunidad(titular: string, firma: string): Required<Carta> {
  const t = titular.trim();
  const f = firma.trim();
  return {
    asunto: t ? `Para La Comunidad: ${t}` : 'Para La Comunidad',
    cuerpo: [`Titular: ${t}`, `Firma: ${f}`, '', 'Pega aquí tu texto.', ''].join('\n'),
  };
}

/**
 * La invitación a escribir en La Comunidad: un artículo en blanco, con la letra del periódico, en el que el lector pone
 * su titular y su firma. El botón le pregunta con qué correo escribe y se lo abre con las dos cosas puestas. Lo que escribe no
 * sale de su navegador hasta entonces.
 */
@Component({
  selector: 'app-escribe-tu',
  imports: [RouterLink, AbrirCorreo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'escribe' },
  styles: `
    :host {
      display: block;
      margin-top: 46px;
      scroll-margin-top: calc(var(--alto-fija) + 16px);
    }
    .escribe {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
      gap: 30px 52px;
      align-items: center;
      padding: 38px 40px;
      background: var(--cream);
    }
    h2 {
      margin: 0 0 12px;
      font-size: 42px;
      line-height: 1.02;
    }
    .invita p {
      margin: 0 0 12px;
      font-size: 19px;
      line-height: 1.5;
    }
    .condiciones {
      margin: 20px 0 0;
      padding: 0;
      list-style: none;
      font: 16px/1.45 var(--sans);
      li {
        padding: 9px 0;
        border-top: 1px solid var(--line);
      }
    }
    /* El hueco: una página en blanco, con sus renglones. */
    .hueco {
      padding: 30px 34px 26px;
      background: var(--paper);
      border: 1px solid var(--line);
    }
    /* El campo crece con lo que se escribe: debajo, el mismo texto invisible marca el alto. */
    .titular {
      position: relative;
      display: grid;
      padding-bottom: 5px;
      border-bottom: 1px solid var(--line);
      font: var(--peso-titular) 38px/1.06 var(--titulares);
      letter-spacing: var(--letras-titular);
      word-spacing: var(--palabras-titular);
      &::after {
        content: attr(data-texto) ' ';
        padding-bottom: 4px;
        visibility: hidden;
      }
      &::after,
      textarea {
        grid-area: 1 / 1;
        min-width: 0;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      textarea {
        width: 100%;
        height: auto;
        field-sizing: content; /* donde se puede, crece en el acto; donde no, con el texto invisible */
        margin: 0;
        padding: 0 0 4px; /* para los rabos de la última línea (g, p): sin sitio, el campo se desplaza al escribir */
        border: 0;
        border-radius: 0;
        background: none;
        resize: none;
        overflow: hidden;
        font: inherit;
        letter-spacing: inherit;
        word-spacing: inherit;
      }
    }
    textarea,
    input {
      caret-color: var(--burgundy);
      &::placeholder {
        color: #77736a;
        opacity: 1;
      }
      &:focus-visible {
        outline: 0;
      }
    }
    /* El cursor, esperando. Parpadea un poco al principio y se queda quieto. */
    .en-blanco:not(:focus-within)::before {
      content: '';
      position: absolute;
      top: 0.06em;
      left: -11px;
      width: 3px;
      height: 0.94em;
      background: var(--burgundy);
      animation: cursor 1.1s steps(1) 4;
    }
    @keyframes cursor {
      50% {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .en-blanco::before {
        animation: none !important;
      }
    }
    .por {
      display: flex;
      align-items: baseline;
      gap: 5px;
      margin: 12px 0 0;
      font: 600 16px/1.5 var(--sans);
      input {
        flex: 1;
        min-width: 0;
        padding: 3px 0;
        border: 0;
        border-bottom: 1px solid transparent;
        border-radius: 0;
        background: none;
      }
    }
    .titular:focus-within,
    .por input:focus-visible {
      border-bottom-color: var(--burgundy);
      box-shadow: 0 1px 0 var(--burgundy);
    }
    .seccion {
      margin: 0;
    }
    .en-seccion {
      color: var(--burgundy);
      font-weight: 600;
    }
    .renglones {
      height: 88px;
      margin: 6px 0 14px;
      background: repeating-linear-gradient(transparent 0 21px, var(--line) 21px 22px);
      mask-image: linear-gradient(#000 25%, transparent);
    }
    .botones {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 22px;
    }
    .correos {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid var(--line);
      font: 16px/1.5 var(--sans);
      p {
        margin: 0 0 12px;
      }
      p:last-child {
        margin: 14px 0 0;
      }
      /* En el móvil no hay nada que elegir: se abre la aplicación de correo. */
      @media (pointer: coarse) {
        .pregunta {
          display: none;
        }
      }
      a {
        color: var(--burgundy);
        text-decoration: underline;
        text-decoration-thickness: 1px;
        text-underline-offset: 3px;
      }
    }
    @media (max-width: 960px) {
      .escribe {
        grid-template-columns: minmax(0, 1fr);
        padding: 32px 30px;
      }
    }
    @media (max-width: 620px) {
      .escribe {
        gap: 22px;
        margin-inline: calc(-1 * var(--gutter));
        padding: 28px var(--gutter) 30px;
      }
      h2 {
        font-size: 34px;
      }
      .invita p {
        font-size: 17px;
      }
      .hueco {
        padding: 22px 20px 20px;
      }
      .titular {
        font-size: 30px;
      }
      .renglones {
        height: 66px;
      }
      .btn {
        width: 100%;
      }
    }
    @media print {
      :host {
        display: none;
      }
    }
  `,
  template: `
    <section class="escribe" aria-labelledby="escribe-titulo">
      <div class="invita">
        <h2 id="escribe-titulo">Este hueco es tuyo</h2>
        <p>
          En La Comunidad publicamos lo que escriben los lectores. Si algo te enfada, te preocupa o ves que nadie lo cuenta,
          escríbelo. Puedes pensar lo contrario que nosotros: solo pedimos que lo argumentes.
        </p>
        @if (detalle()) {
          <ul class="condiciones">
            <li>Fírmalo con tu nombre y apellidos.</li>
            <li>Cuenta tus razones y separa los hechos de tu opinión. Si das un dato, di de dónde sale.</li>
            <li>Lo lee un editor y, si encaja, sale en La Comunidad con tu firma.</li>
            <li>
              El texto sigue siendo tuyo. Al mandárnoslo, nos autorizas a publicarlo.
              <a class="read-link" routerLink="/aviso-legal" fragment="lectores">Todas las condiciones</a>
            </li>
          </ul>
        } @else {
          <a class="read-link" routerLink="/seccion/la-comunidad" fragment="escribe">Cómo funciona</a>
        }
      </div>

      <div class="hueco" role="group" aria-label="Tu artículo">
        <div class="titular" [class.en-blanco]="!titular()" [attr.data-texto]="titular() || pista">
          <textarea
            rows="1"
            aria-label="Tu titular"
            [attr.maxlength]="maximo"
            [placeholder]="pista"
            [value]="titular()"
            (input)="escribe($event)"
            (keydown.enter)="$event.preventDefault(); nombre.focus()"
          ></textarea>
        </div>
        <p class="por">
          <label for="escribe-firma">Por</label>
          <input
            #nombre
            id="escribe-firma"
            type="text"
            autocomplete="name"
            maxlength="80"
            placeholder="tu nombre y apellidos"
            [value]="firma()"
            (input)="firma.set(nombre.value)"
            (keydown.enter)="mandar.click()"
          />
        </p>
        <p class="story-meta seccion"><span class="en-seccion">La Comunidad</span>, {{ hoy }}</p>
        <div class="renglones" aria-hidden="true"></div>
        <div class="botones">
          <button #mandar class="btn btn--primary" type="button" aria-controls="escribe-correos" [attr.aria-expanded]="eligiendo()" (click)="eligiendo.set(true)">
            Mándanos tu artículo
          </button>
          <button class="read-link" type="button" (click)="idea()">Dame una idea</button>
        </div>
        <div class="correos" id="escribe-correos" [hidden]="!eligiendo()">
          @if (eligiendo()) {
            <p role="status">
              <span class="pregunta">¿Con qué correo escribes? </span>Se abre un mensaje con tu titular y tu firma: pega el texto y envíalo.
            </p>
            <app-abrir-correo [asunto]="carta().asunto" [cuerpo]="carta().cuerpo" />
            <p>O escríbenos tú a <a routerLink="/contacto">{{ email }}</a></p>
          }
        </div>
      </div>
    </section>
  `,
})
export class EscribeTu {
  /** En La Comunidad se explica qué se pide; en la portada, un enlace a esa explicación. */
  readonly detalle = input(false);

  protected readonly pista = 'Escribe aquí tu titular';
  protected readonly maximo = MAX_TITULAR;
  protected readonly email = CONTACT_EMAIL;
  protected readonly hoy = formatFecha(new Date());

  protected readonly titular = signal('');
  protected readonly firma = signal('');
  protected readonly carta = computed(() => cartaComunidad(this.titular(), this.firma()));
  /** Ya ha pulsado el botón: toca elegir con qué correo. */
  protected readonly eligiendo = signal(false);

  private siguiente = 0;
  private tecleo: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.para());
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      if (!this.detalle()) return;
      // Quien viene de «¿Lo ves de otra manera?», al final de un artículo, trae puesto a qué responde.
      const t: unknown = history.state?.respuesta;
      if (typeof t === 'string') this.titular.set(`Respuesta a «${t}»`.slice(0, MAX_TITULAR));
      // Al llegar por un enlace de la propia web, esto aparece cuando el router ya ha intentado bajar hasta aquí.
      if (location.hash === '#escribe' && history.state?.navigationId > 1) host.scrollIntoView();
    });
  }

  protected escribe(event: Event): void {
    this.para();
    // Un titular va en una línea: si se pega texto con saltos, se quitan.
    this.titular.set((event.target as HTMLTextAreaElement).value.replace(/\s*\n\s*/g, ' '));
  }

  /** Teclea un titular de ejemplo, letra a letra; con cada pulsación, otro. */
  protected idea(): void {
    this.para();
    const texto = IDEAS[this.siguiente++ % IDEAS.length];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.titular.set(texto);
      return;
    }
    let letras = 0;
    this.titular.set('');
    this.tecleo = setInterval(() => {
      this.titular.set(texto.slice(0, ++letras));
      if (letras === texto.length) this.para();
    }, 32);
  }

  private para(): void {
    clearInterval(this.tecleo);
  }
}
