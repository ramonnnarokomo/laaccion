import { createHash } from 'node:crypto';

/**
 * Piezas de seguridad del servidor web, aparte de server.ts para poder probarlas (security.spec.ts):
 * de quién es cada petición, cuánto se puede enviar y qué scripts puede ejecutar una página.
 */

type Env = Record<string, string | undefined>;

// ------------------------------------------------------------------ IP real del lector

/**
 * Cabecera de la que sale la IP del lector. En Railway es X-Real-IP: su borde la escribe siempre y pisa
 * la que mande el cliente, así que no se puede falsificar. X-Forwarded-For no vale para esto: Railway
 * puede añadirle detrás una IP suya, y entonces req.ip es la misma para todos los lectores (solo
 * contaría el primer voto de cada encuesta y el límite de accesos al panel sería compartido).
 */
export function clientIpHeader(env: Env): string {
  const configured = (env['CLIENT_IP_HEADER'] ?? '').trim().toLowerCase();
  if (configured) return configured;
  const onRailway = Boolean(env['RAILWAY_ENVIRONMENT_NAME'] || env['RAILWAY_ENVIRONMENT_ID'] || env['RAILWAY_PROJECT_ID']);
  return onRailway ? 'x-real-ip' : '';
}

/** IP que se le pasa al backend: la de la cabecera de confianza o, si no viene, la que calcula Express. */
export function clientIp(fromHeader: string | undefined, fromExpress: string | undefined): string {
  const first = (fromHeader ?? '').split(',')[0].trim();
  return first || (fromExpress ?? '').trim();
}

// ------------------------------------------------------------------ Tamaño de lo que se envía

/** Entrar y votar son unas decenas de bytes más el token del captcha (2 KB como mucho). */
const PUBLIC_BODY_LIMIT = 16 * 1024;
/** Panel: fotos de 5 MB (6 MB por petición en el back) y artículos largos. */
const PANEL_BODY_LIMIT = 7 * 1024 * 1024;

/**
 * Tope de bytes para el cuerpo de una petición a la API. Lo que puede enviar cualquiera sin iniciar
 * sesión tiene un tope muy bajo: así no se puede llenar la memoria del backend con envíos gigantes.
 */
export function bodyLimit(path: string): number {
  return path.startsWith('/api/v1/admin/') ? PANEL_BODY_LIMIT : PUBLIC_BODY_LIMIT;
}

// ------------------------------------------------------------------ Scripts en línea y CSP

/** Contenido de los <script> en línea ejecutables de un HTML (ni los de src ni los de datos JSON). */
export function inlineScripts(html: string): string[] {
  const out: string[] = [];
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(attrs) || /\btype\s*=\s*["']?application\/(?:ld\+)?json/i.test(attrs)) continue;
    out.push(body);
  }
  return out;
}

/** Arranque de los eventos que escribe Angular en cada página: solo lleva nombres de eventos. */
const NAMES = '\\[(?:"[\\w:.-]+"(?:,"[\\w:.-]+")*)?\\]';
const EVENT_BOOTSTRAP = new RegExp(`^window\\.__jsaction_bootstrap\\(document\\.body,"[\\w-]+",${NAMES},${NAMES}\\);?$`);

/**
 * Huellas ('sha256-…') de los scripts en línea que se permiten en una página pintada en el servidor:
 * los que trae el propio build (`trusted`) y el arranque de eventos. Un script que se colara en el
 * contenido no está en esa lista, así que el navegador no lo ejecuta.
 */
export function allowedScriptHashes(html: string, trusted: ReadonlySet<string>): string[] {
  return hashes(inlineScripts(html).filter((body) => trusted.has(body) || EVENT_BOOTSTRAP.test(body)));
}

/** Huellas de todos los scripts en línea de un HTML del que nos fiamos (páginas generadas en el build). */
export function allScriptHashes(html: string): string[] {
  return hashes(inlineScripts(html));
}

function hashes(scripts: string[]): string[] {
  return [...new Set(scripts)].map((body) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
}
