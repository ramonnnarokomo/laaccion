import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { SITE_NAME, SeoService, absoluteUrl } from '../../core/seo/seo.service';
import { CONTACT_EMAIL, ORG_ID, WEBSITE_ID, breadcrumbNode, organizationNode } from '../../core/seo/site-data';
import { Carta } from '../../core/util/correo';
import { AbrirCorreo } from '../../shared/ui/abrir-correo';
import { Redes } from '../../shared/ui/redes';

interface Motivo {
  /** También es su ancla: /contacto#error lo abre. */
  id: string;
  titulo: string;
  /** Qué tiene que llevar el mensaje. */
  pon: readonly string[];
  mas?: { ruta: string; ancla?: string; texto: string };
  carta: Carta;
}

/** Los motivos para escribir, con el mensaje ya empezado. «{articulo}» se cambia por el enlace del artículo del que se viene. */
const MOTIVOS: readonly Motivo[] = [
  {
    id: 'comunidad',
    titulo: 'Quiero publicar un texto',
    pon: [
      'El titular y el texto, escrito por ti.',
      'Tu nombre y apellidos, que es la firma. Si eres menor de edad, también el permiso de tu madre, tu padre o tu tutor.',
      'De dónde salen los datos, si das alguno.',
    ],
    mas: { ruta: '/seccion/la-comunidad', ancla: 'escribe', texto: 'Cómo funciona La Comunidad' },
    carta: { asunto: 'Para La Comunidad', cuerpo: 'Titular: \nFirma: \n\nPega aquí tu texto.\n' },
  },
  {
    id: 'error',
    titulo: 'He visto un error',
    pon: ['El enlace del artículo.', 'Qué está mal y cuál es el dato bueno.', 'Dónde podemos comprobarlo, si lo sabes.'],
    mas: { ruta: '/como-trabajamos', ancla: 'errores', texto: 'Qué hacemos con los errores' },
    carta: { asunto: 'Error en un artículo', cuerpo: 'Artículo: {articulo}\nQué está mal: \nEl dato bueno: \nDónde se comprueba: \n' },
  },
  {
    id: 'rectificacion',
    titulo: 'Un artículo habla de mí y no es verdad',
    pon: [
      'El enlace del artículo.',
      'Los hechos que no son ciertos y el texto que quieres que publiquemos.',
      'Tu nombre y apellidos. Si escribes en nombre de otra persona, dilo.',
    ],
    mas: { ruta: '/aviso-legal', ancla: 'rectificaciones', texto: 'Tu derecho a rectificar y sus plazos' },
    carta: {
      asunto: 'Solicitud de rectificación',
      cuerpo: 'Artículo: {articulo}\nHechos que no son ciertos: \nMi rectificación: \n\nNombre y apellidos: \n',
    },
  },
  {
    id: 'tablon',
    titulo: 'Organizo algo y quiero colgarlo en El Tablón',
    pon: ['Qué es, qué día y dónde.', 'Quién lo organiza.', 'Un enlace con más información, si lo hay.'],
    mas: { ruta: '/tablon', texto: 'Ver El Tablón' },
    carta: { asunto: 'Para El Tablón', cuerpo: 'Qué es: \nDía y hora: \nDónde: \nQuién lo organiza: \nEnlace: \n' },
  },
  {
    id: 'colaborar',
    titulo: 'Quiero echar una mano',
    pon: [
      'Quién eres y qué te gustaría hacer: escribir, corregir, grabar…',
      'Si quieres salir a la calle a preguntar con nosotros. Las salidas son abiertas y te avisamos de la próxima.',
    ],
    mas: { ruta: '/articulo/salimos-a-la-calle-a-preguntar', texto: 'Cómo preguntamos en la calle' },
    carta: { asunto: 'Quiero echar una mano', cuerpo: '' },
  },
  {
    id: 'datos',
    titulo: 'Quiero ver, corregir o borrar mis datos',
    pon: ['Qué quieres que hagamos.', 'De qué datos hablas: un correo, un texto, un vídeo…', 'El enlace, si están publicados.'],
    mas: { ruta: '/privacidad', ancla: 'derechos', texto: 'Tus derechos, uno a uno' },
    carta: { asunto: 'Mis datos personales', cuerpo: 'Qué quiero que hagáis: \nDe qué datos hablo: \nEnlace, si están publicados: \n' },
  },
];

/**
 * Contacto. La dirección, con maneras de abrirla que funcionan aunque no haya un programa de correo, y los motivos más
 * habituales con lo que hay que poner en cada uno. A cada motivo se llega directo con su ancla (/contacto#error), y con
 * ?articulo= va puesto el enlace del artículo. Página estática: se genera en el build (prerender).
 */
@Component({
  selector: 'app-contact-page',
  imports: [RouterLink, AbrirCorreo, Redes],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .contacto {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
      gap: 40px 64px;
      align-items: start;
    }
    .direccion {
      position: sticky;
      top: calc(var(--alto-fija) + 26px);
      container-type: inline-size;
      padding: 34px 36px 32px;
      background: var(--cream);
      strong {
        display: block;
        margin: 0 0 20px;
        /* La dirección, entera en una línea en cualquier ancho. */
        font: var(--peso-titular) min(46px, 9.4cqi) / 1.1 var(--titulares);
        letter-spacing: var(--letras-titular);
        user-select: all;
      }
      p {
        margin: 0 0 16px;
        font: 16px/1.5 var(--sans);
      }
      .redes {
        margin: 26px 0 0;
        padding-top: 16px;
        border-top: 1px solid var(--line);
      }
    }
    h2 {
      margin: 0 0 6px;
      font-size: 32px;
      line-height: 1.08;
    }
    .como {
      margin: 0 0 18px;
      font-size: 18px;
      line-height: 1.5;
      color: var(--stone);
    }
    details {
      border-top: 1px solid var(--line);
      scroll-margin-top: calc(var(--alto-fija) + 16px);
      &:last-of-type {
        border-bottom: 1px solid var(--line);
      }
    }
    summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      min-height: 58px;
      padding: 10px 0;
      font: var(--peso-titular) 23px/1.15 var(--titulares);
      letter-spacing: var(--letras-titular);
      word-spacing: var(--palabras-titular);
      cursor: pointer;
      list-style: none;
      &::-webkit-details-marker {
        display: none;
      }
      &::after {
        content: '';
        flex: none;
        width: 9px;
        height: 9px;
        margin: -5px 5px 0 0;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        rotate: 45deg;
      }
      &:hover {
        color: var(--burgundy);
      }
    }
    details[open] summary::after {
      margin-top: 5px;
      rotate: 225deg;
    }
    .dentro {
      padding: 0 0 24px;
      font: 16px/1.5 var(--sans);
      ul {
        margin: 6px 0 18px;
        padding-left: 1.2em;
      }
      li {
        margin-bottom: 5px;
      }
      .read-link {
        margin-top: 14px;
      }
    }
    /* En el móvil no hay nada que elegir: se abre la aplicación de correo. */
    @media (pointer: coarse) {
      .pregunta {
        display: none;
      }
    }
    @media (max-width: 960px) {
      .contacto {
        grid-template-columns: minmax(0, 1fr);
      }
      .direccion {
        position: static;
      }
    }
    @media (max-width: 620px) {
      .direccion {
        margin-inline: calc(-1 * var(--gutter));
        padding: 26px var(--gutter);
      }
      h2 {
        font-size: 27px;
      }
      summary {
        font-size: 21px;
      }
    }
  `,
  template: `
    <header class="page-head">
      <h1>Escríbenos</h1>
      <p class="lead">Te lee uno de los editores.</p>
    </header>

    <div class="contacto">
      <section class="direccion" aria-label="Nuestra dirección">
        <strong>{{ correo }}</strong>
        <p class="pregunta">¿Con qué correo escribes?</p>
        <app-abrir-correo />
        <div class="redes">
          <p>También estamos aquí:</p>
          <app-redes />
        </div>
      </section>

      <section aria-labelledby="motivos">
        <h2 id="motivos">¿Para qué nos escribes?</h2>
        <p class="como">Abre lo tuyo: te decimos qué poner y el mensaje sale ya empezado.</p>
        @for (m of motivos(); track m.id) {
          <details name="motivo" [id]="m.id" [open]="abierto() === m.id">
            <summary>{{ m.titulo }}</summary>
            <div class="dentro">
              <ul>
                @for (linea of m.pon; track linea) {
                  <li>{{ linea }}</li>
                }
              </ul>
              <app-abrir-correo [asunto]="m.carta.asunto ?? ''" [cuerpo]="m.carta.cuerpo ?? ''" />
              @if (m.mas; as e) {
                <a class="read-link" [routerLink]="e.ruta" [fragment]="e.ancla">{{ e.texto }}</a>
              }
            </div>
          </details>
        }
      </section>
    </div>
  `,
})
export class ContactPage {
  protected readonly correo = CONTACT_EMAIL;
  private readonly ruta = inject(ActivatedRoute);
  protected readonly abierto = toSignal(this.ruta.fragment, { initialValue: null });
  /** El artículo del que se viene: solo el nombre de su dirección, y solo si tiene la forma que tienen los nuestros. */
  private readonly articulo = toSignal(
    this.ruta.queryParamMap.pipe(
      map((q) => q.get('articulo') ?? ''),
      map((slug) => (/^[a-z0-9-]{1,160}$/.test(slug) ? absoluteUrl(`/articulo/${slug}`) : '')),
    ),
    { initialValue: '' },
  );
  protected readonly motivos = computed(() =>
    MOTIVOS.map((m) => ({ ...m, carta: { ...m.carta, cuerpo: m.carta.cuerpo?.replace('{articulo}', this.articulo()) } })),
  );

  constructor() {
    inject(SeoService).set({
      title: 'Escríbenos',
      description: `Cómo escribir a ${SITE_NAME}: publicar un texto, avisar de un error, pedir una rectificación, colgar algo en El Tablón o echar una mano.`,
      path: '/contacto',
      jsonLd: [
        {
          '@type': 'ContactPage',
          '@id': absoluteUrl('/contacto'),
          url: absoluteUrl('/contacto'),
          name: `Escríbenos — ${SITE_NAME}`,
          inLanguage: 'es-ES',
          isPartOf: { '@id': WEBSITE_ID },
          about: { '@id': ORG_ID },
        },
        organizationNode(),
        breadcrumbNode([
          { name: 'Portada', path: '/' },
          { name: 'Escríbenos', path: '/contacto' },
        ]),
      ],
    });
  }
}
