import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../../core/seo/seo.service';
import { CONTACT_EMAIL, EDITORS } from '../../core/seo/site-data';
import { PaginaCasa, Parte } from '../../shared/ui/pagina-casa';
import { Guardado } from './guardado';

type LegalKind = 'aviso' | 'privacidad' | 'cookies';

/** El índice de cada página. Los títulos son los mismos que los de sus h2 (lo comprueba legal-page.spec.ts). */
const PAGINAS: Record<LegalKind, { title: string; path: string; description: string; partes: readonly Parte[] }> = {
  aviso: {
    title: 'Aviso legal',
    path: '/aviso-legal',
    description: 'Quién responde de LA ACCIÓN, qué puedes hacer con lo que publicamos, qué pasa con los textos de los lectores y cómo pedir una rectificación.',
    partes: [
      { id: 'titular', titulo: 'Quién responde de esta web' },
      { id: 'que-es', titulo: 'Qué es LA ACCIÓN' },
      { id: 'uso', titulo: 'Qué puedes hacer con lo que publicamos' },
      { id: 'fotos', titulo: 'Las fotos de otros autores' },
      { id: 'lectores', titulo: 'Si nos mandas un texto' },
      { id: 'opiniones', titulo: 'De quién es cada opinión' },
      { id: 'rectificaciones', titulo: 'Errores y rectificaciones' },
      { id: 'comentarios', titulo: 'Comentarios en nuestras redes sociales' },
      { id: 'enlaces', titulo: 'Enlaces y responsabilidad' },
      { id: 'ley', titulo: 'Ley aplicable' },
    ],
  },
  privacidad: {
    title: 'Política de privacidad',
    path: '/privacidad',
    description: 'Qué datos tuyos ve LA ACCIÓN según lo que hagas, para qué los usa, cuánto los guarda, quién más los ve y cómo pedir que los borremos.',
    partes: [
      { id: 'responsable', titulo: 'Quién responde de tus datos' },
      { id: 'datos', titulo: 'Qué sabemos de ti, según lo que hagas' },
      { id: 'proveedores', titulo: 'Quién más los ve' },
      { id: 'derechos', titulo: 'Tus derechos y cómo pedirlos' },
      { id: 'seguridad', titulo: 'Cómo los protegemos' },
      { id: 'menores', titulo: 'Si eres menor' },
      { id: 'cambios', titulo: 'Si esto cambia' },
    ],
  },
  cookies: {
    title: 'Política de cookies',
    path: '/cookies',
    description: 'Lo que LA ACCIÓN guarda en tu navegador, para qué, cuánto dura y cómo borrarlo. Sin publicidad ni analítica.',
    partes: [
      { id: 'que-son', titulo: 'Qué es una cookie' },
      { id: 'cuales', titulo: 'Qué guardamos' },
      { id: 'aviso', titulo: 'Por qué no ves un aviso de cookies' },
      { id: 'terceros', titulo: 'Vídeos y verificación de otros' },
      { id: 'borrar', titulo: 'Cómo borrarlas o bloquearlas' },
      { id: 'cambios', titulo: 'Si esto cambia' },
    ],
  },
};

/** Un caso de la política de privacidad: qué datos tratamos de quien hace eso. */
interface Caso {
  id: string;
  titulo: string;
  /** Cómo lo diría el lector, para los atajos. */
  corto: string;
  datos: string;
  para: string;
  base: string;
  tiempo: string;
  enlace?: { ruta: string; ancla: string; texto: string };
}

/** Todo sale del código o de cómo se trabaja de verdad: si cambia lo uno, hay que cambiar lo otro. */
const CASOS: readonly Caso[] = [
  {
    id: 'leer',
    corto: 'Solo leo',
    titulo: 'Si solo lees',
    datos: 'Tu dirección IP y el navegador que usas. Quedan apuntados en los registros del servidor, como en casi cualquier web.',
    para: 'Para que la web funcione y para frenar ataques.',
    base: 'Interés legítimo en la seguridad de la web (artículo 6.1.f del RGPD).',
    tiempo: 'Como mucho 90 días, que es lo que guarda sus registros Railway, nuestro alojamiento.',
  },
  {
    id: 'votar',
    corto: 'He votado',
    titulo: 'Si votas en una encuesta',
    datos:
      'Una huella cifrada e irreversible que sale de tu IP. No guardamos la IP ni apuntamos la huella junto a tu respuesta, que solo suma uno al recuento. Además, Cloudflare Turnstile mira datos técnicos de tu conexión, como la IP y el navegador.',
    para: 'Que cada conexión vote una sola vez y que no voten los robots.',
    base: 'Interés legítimo en que el resultado sea limpio (artículo 6.1.f).',
    tiempo: 'La huella se borra al cerrar la encuesta. Queda el recuento, que no dice nada de nadie.',
  },
  {
    id: 'escribir',
    corto: 'Os he escrito',
    titulo: 'Si nos escribes',
    datos: 'Tu correo, tu nombre si lo pones y lo que nos cuentes.',
    para: 'Contestarte. Si nos lo pides, también avisarte de las próximas salidas a la calle.',
    base:
      'Interés legítimo en responderte (artículo 6.1.f). Si nos pides avisos, tu consentimiento (6.1.a). Si ejerces un derecho, la obligación legal de atenderte (6.1.c).',
    tiempo:
      'El necesario para atenderte, o hasta que nos pidas que lo borremos. Lo que nos pidas sobre tus derechos, hasta tres años, para poder demostrar que contestamos.',
  },
  {
    id: 'texto',
    corto: 'Os he mandado un texto',
    titulo: 'Si nos mandas un texto para La Comunidad',
    datos:
      'El texto, el nombre con el que lo firmas y tu correo. Si en él cuentas tus ideas políticas, tu religión o tu salud, también eso se hace público.',
    para: 'Leerlo, hablar contigo de los cambios y publicarlo con tu firma en la web y en nuestras redes.',
    base: 'Tu consentimiento, explícito para lo más delicado (artículos 6.1.a y 9.2.a). Puedes retirarlo cuando quieras.',
    tiempo: 'Mientras siga publicado. Si nos pides que lo quitemos, lo quitamos.',
    enlace: { ruta: '/aviso-legal', ancla: 'lectores', texto: 'Las condiciones, en el aviso legal' },
  },
  {
    id: 'video',
    corto: 'Salgo en un vídeo',
    titulo: 'Si sales en nuestros vídeos de calle',
    datos: 'Tu imagen, tu voz y las opiniones que des, incluidas las políticas.',
    para: 'Hacer vídeos divulgativos y difundirlos en la web y en redes.',
    base: 'Tu consentimiento explícito y por escrito (artículos 6.1.a y 9.2.a). Puedes retirarlo cuando quieras.',
    tiempo: 'Mientras el vídeo esté publicado o hasta que retires el permiso.',
  },
  {
    id: 'redes',
    corto: 'Os sigo en redes',
    titulo: 'Si nos sigues o comentas en redes',
    datos: 'Tu nombre de usuario, lo que comentas y las estadísticas que nos da cada red, que son totales y no dicen quién es quién.',
    para: 'Contestarte y moderar los comentarios.',
    base: 'Interés legítimo en atender nuestras cuentas (artículo 6.1.f). De lo demás responden Instagram, TikTok y YouTube, cada una con su política.',
    tiempo: 'Mientras el comentario siga publicado.',
    enlace: { ruta: '/aviso-legal', ancla: 'comentarios', texto: 'Nuestras normas para comentar' },
  },
  {
    id: 'articulo',
    corto: 'Salgo en un artículo',
    titulo: 'Si sales en un artículo',
    datos:
      'Tu nombre, tu cargo y lo que haces o dices en la vida pública. Sale de documentos oficiales, de la prensa o de lo que tú has publicado.',
    para: 'Informar y opinar sobre asuntos de interés público.',
    base:
      'Interés legítimo en informar (artículo 6.1.f), al amparo de la libertad de información (artículo 20 de la Constitución). Las ideas políticas, cuando la propia persona las ha hecho públicas (9.2.e).',
    tiempo: 'El artículo se queda en el archivo. Si algo no es cierto o se ha quedado viejo, puedes pedir que lo cambiemos.',
    enlace: { ruta: '/aviso-legal', ancla: 'rectificaciones', texto: 'Errores y rectificaciones' },
  },
  {
    id: 'redaccion',
    corto: 'Soy de la redacción',
    titulo: 'Si trabajas en la redacción',
    datos: 'Tu nombre, tu correo, cuándo entras en el panel y qué publicas o cambias en él.',
    para: 'Gestionar la publicación y saber quién hizo cada cambio.',
    base: 'Tu relación con la redacción (artículo 6.1.b).',
    tiempo: 'Mientras tengas cuenta. El registro de cambios se conserva para saber quién publicó cada texto.',
  },
];

const NAVEGADORES = [
  { nombre: 'Chrome', ayuda: 'https://support.google.com/chrome/answer/95647?hl=es' },
  { nombre: 'Firefox', ayuda: 'https://support.mozilla.org/es/kb/Borrar%20cookies' },
  { nombre: 'Safari en el Mac', ayuda: 'https://support.apple.com/es-es/guide/safari/sfri11471/mac' },
  { nombre: 'Safari en el iPhone', ayuda: 'https://support.apple.com/es-es/105082' },
  { nombre: 'Edge', ayuda: 'https://support.microsoft.com/es-es/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use' },
];

/**
 * Textos legales (LSSI, RGPD y LOPDGDD, Ley de Propiedad Intelectual y derecho de rectificación), escritos para que se
 * entiendan. La LSSI pide NIF y domicilio a quien presta un servicio con actividad económica (artículo 10 y anexo, letra a)
 * y LA ACCIÓN no la tiene. Si algún día hay ingresos (anuncios, donaciones, suscripciones), habrá que ponerlos: lo ideal es
 * una asociación con su propio NIF. Conviene que lo revise un abogado.
 */
@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, PaginaCasa, Guardado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    /* Los atajos a cada caso. */
    .lo-tuyo {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 14px 0 6px;
      padding: 0;
      list-style: none;
      font: 15px/1.3 var(--sans);
      li {
        margin: 0;
      }
      a {
        display: block;
        padding: 11px 13px;
        border: 1px solid var(--line);
        text-decoration: none;
        &:hover {
          background: var(--cream);
        }
      }
    }
    small {
      display: block;
      font-size: 13.4px;
      font-weight: 400;
      color: var(--stone);
    }
    .btn {
      background: var(--paper);
      text-decoration: none;
    }
  `,
  templateUrl: './legal-page.html',
})
export class LegalPage {
  protected readonly kind: LegalKind = inject(ActivatedRoute).snapshot.data['legal'];
  protected readonly partes = PAGINAS[this.kind].partes;
  protected readonly casos = CASOS;
  protected readonly navegadores = NAVEGADORES;
  protected readonly correo = CONTACT_EMAIL;
  /** Los mismos editores que en Quiénes somos y en el pie (site-data.ts), para que no se desincronicen. */
  protected readonly editores = new Intl.ListFormat('es', { type: 'conjunction' }).format(EDITORS.map((e) => e.name));

  constructor() {
    const { title, path, description } = PAGINAS[this.kind];
    inject(SeoService).set({ title, path, description });
  }
}
