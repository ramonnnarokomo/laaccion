import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import express, { type NextFunction, type Request as ExpressRequest, type Response as ExpressResponse } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { allScriptHashes, allowedScriptHashes, bodyLimit, clientIp, clientIpHeader, inlineScripts } from './server/security';

/**
 * Servidor de LA ACCIÓN (Railway):
 *  - Renderiza Angular en el servidor (SSR) para SEO y vistas previas en redes.
 *  - Hace de proxy de /api y /media hacia el backend por la red privada: el navegador solo habla
 *    con este dominio (sin CORS y con cookies de primera parte) y el backend no queda expuesto.
 *  - Sirve robots.txt, sitemap.xml, rss.xml y /healthz, y añade cabeceras de seguridad.
 *
 * Variables de entorno:
 *  PORT              puerto (Railway lo pone solo)
 *  API_URL           URL interna del backend, p. ej. http://backend.railway.internal:8080
 *  SITE_URL          URL pública canónica: https://www.laaccion.com (IONOS no permite apuntar el dominio
 *                    sin www a Railway; laaccion.com redirige a www desde el panel de IONOS)
 *  NG_ALLOWED_HOSTS  hosts admitidos, separados por comas (además de los de angular.json)
 *  TRUST_PROXY_HOPS  nº de proxies delante (Railway: 1). Sirve para saber si la petición llegó por https.
 *  TURNSTILE_SITE_KEY site key pública de Cloudflare Turnstile (la secreta va en el back)
 *  CLIENT_IP_HEADER  cabecera con la IP real del lector. En Railway no hay que ponerla: se usa X-Real-IP.
 *                    Solo si TODO el tráfico entra por Cloudflare: cf-connecting-ip
 */

const env = process.env;
const API_URL = (env['API_URL'] || 'http://localhost:8080').replace(/\/+$/, '');
const SITE_URL = (env['SITE_URL'] || 'https://www.laaccion.com').replace(/\/+$/, '');
const TRUST_PROXY_HOPS = Number.parseInt(env['TRUST_PROXY_HOPS'] ?? '1', 10);
const IS_PROD = env['NODE_ENV'] === 'production';
const CLIENT_IP_HEADER = clientIpHeader(env);
const SITE_HOST = new URL(SITE_URL).host;

const browserDistFolder = join(import.meta.dirname, '../browser');

/**
 * Durante el SSR, Angular convierte las peticiones relativas (/api/...) en absolutas contra el
 * dominio público de la petición entrante. Aquí se desvían directamente al backend por la red
 * privada, sin salir a internet. Se hace a nivel de fetch (y no con un interceptor de Angular) para
 * que la caché de transferencia SSR → navegador use la misma clave en los dos lados y el navegador
 * no repita las peticiones al hidratar.
 */
const nativeFetch = globalThis.fetch.bind(globalThis);
const apiOrigin = new URL(API_URL).origin;
globalThis.fetch = async (input: string | URL | globalThis.Request, init?: RequestInit) => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  let target: string | null = null;
  try {
    const url = new URL(raw);
    if (url.origin !== apiOrigin && url.pathname.startsWith('/api/v1/')) target = API_URL + url.pathname + url.search;
  } catch {
    // URL relativa o no válida: se deja tal cual
  }
  if (!target) return nativeFetch(input, init);
  const method = (init?.method ?? (input instanceof globalThis.Request ? input.method : 'GET')).toUpperCase();
  const res = await nativeFetch(input instanceof globalThis.Request ? new globalThis.Request(target, input) : target, init);
  return method === 'GET' ? cacheableForTransfer(res) : res;
};

/**
 * Spring Security marca todas las respuestas con «Cache-Control: no-cache, no-store» y la API
 * pública manda además una cookie XSRF-TOKEN nueva. Con cualquiera de las dos, Angular se niega a
 * guardar la respuesta en la caché de transferencia, y el navegador vuelve a pedir el artículo al
 * hidratar. El renderizador de Google no podía hacer esa segunda petición, y la página caía en
 * estado de error: «noindex» y canónica a la portada (así se desindexaron los artículos en nov. 2026).
 * Estas respuestas solo las usa el SSR para pintar la página y nunca llegan así al navegador, así
 * que se les quitan esas cabeceras.
 */
function cacheableForTransfer(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const name of ['set-cookie', 'cache-control', 'pragma', 'expires', 'content-encoding', 'content-length']) {
    headers.delete(name);
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const app = express();
app.disable('x-powered-by');
// Railway pone un proxy delante: sin esto, req.protocol diría http aunque el lector venga por https.
// La IP del lector no sale de aquí en producción, sino de X-Real-IP (ver clientIpHeader).
app.set('trust proxy', Number.isFinite(TRUST_PROXY_HOPS) ? TRUST_PROXY_HOPS : 1);

const allowedHosts = (env['NG_ALLOWED_HOSTS'] ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

const angularApp = new AngularNodeAppEngine({
  allowedHosts,
  // Sin esto, Angular 21 ignora las cabeceras X-Forwarded-* del proxy de Railway y cae a render en cliente.
  trustProxyHeaders: ['x-forwarded-for', 'x-forwarded-proto', 'x-forwarded-host', 'x-forwarded-port'],
});

// ------------------------------------------------------------------ Cabeceras de seguridad

/** CSP para respuestas que no son HTML (JSON, XML, imágenes...). */
const BASE_CSP = "default-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'";

const FRAME_HOSTS = [
  'https://www.youtube-nocookie.com',
  'https://www.youtube.com',
  'https://www.tiktok.com',
  'https://www.instagram.com',
  'https://player.vimeo.com',
  'https://challenges.cloudflare.com',
];

/**
 * Scripts en línea que trae el propio build (el «contrato» de eventos de Angular). Se sacan de las
 * páginas prerenderizadas, que se generan al compilar y no llevan nada que haya escrito un usuario.
 */
const trustedScripts = new Set<string>();
/** Esas mismas páginas: ruta -> fichero. */
const prerenderedPages = new Map<string, string>();
if (existsSync(browserDistFolder)) {
  for (const dir of readdirSync(browserDistFolder, { withFileTypes: true })) {
    const page = join(browserDistFolder, dir.name, 'index.html');
    if (!dir.isDirectory() || !existsSync(page)) continue;
    prerenderedPages.set(`/${dir.name}`, page);
    inlineScripts(readFileSync(page, 'utf8')).forEach((s) => trustedScripts.add(s));
  }
}

/** De aquí saca las fotos libres el buscador del panel (busca-foto.ts). Las páginas públicas no lo necesitan. */
const PHOTO_HOSTS = ['https://commons.wikimedia.org', 'https://upload.wikimedia.org'];

/** CSP de las páginas pintadas en el servidor: solo se permiten los scripts en línea de Angular. */
function ssrPageCsp(html: string, isPanel: boolean): string {
  // En desarrollo no hay páginas prerenderizadas (y no se expone a nadie): se permiten los que haya.
  const scripts = IS_PROD && trustedScripts.size ? allowedScriptHashes(html, trustedScripts) : allScriptHashes(html);
  return pageCsp(scripts, isPanel ? PHOTO_HOSTS : []);
}

/**
 * CSP de las páginas. Los <script> en línea se permiten uno a uno, por su huella SHA-256: así no hace
 * falta 'unsafe-inline' en scripts. (security.autoCsp de Angular no se puede usar con SSR.)
 */
function pageCsp(scriptHashes: string[], connectHosts: string[] = []): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${scriptHashes.join(' ')} https://challenges.cloudflare.com`.replace(/\s+/g, ' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    ['connect-src', "'self'", 'https://challenges.cloudflare.com', ...connectHosts, ...(IS_PROD ? [] : ['ws:', 'wss:'])].join(' '),
    `frame-src ${FRAME_HOSTS.join(' ')}`,
    "media-src 'self' https:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(IS_PROD ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

app.use((_req: ExpressRequest, res: ExpressResponse, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', BASE_CSP);
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

/** Configuración pública que se puede cambiar sin recompilar (solo valores públicos). */
app.get('/config.json', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({ turnstileSiteKey: env['TURNSTILE_SITE_KEY'] ?? '' });
});

app.get('/healthz', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ status: 'ok' });
});

// En producción: todo a https y a un único dominio (el de SITE_URL, con o sin www), mejor para SEO.
const BARE_HOST = SITE_HOST.replace(/^www\./, '');
app.use((req, res, next) => {
  if (!IS_PROD) return next();
  const host = req.get('host') ?? '';
  const wrongHost = host !== SITE_HOST && (host === BARE_HOST || host === `www.${BARE_HOST}`);
  if (wrongHost || (req.protocol === 'http' && host === SITE_HOST)) {
    return res.redirect(301, SITE_URL + req.originalUrl);
  }
  next();
});

// ------------------------------------------------------------------ Proxy hacia el backend

function tooLarge(res: ExpressResponse): void {
  if (res.headersSent) return;
  res.setHeader('Connection', 'close');
  res.status(413).type('application/problem+json').send(
    JSON.stringify({ title: 'Content Too Large', status: 413, detail: 'Lo que envías ocupa demasiado.' }),
  );
}

/**
 * Prepara cada petición antes de pasarla al backend. Las cabeceras de confianza se escriben aquí, en la
 * petición que entra, y no en los eventos de la librería del proxy: así valen siempre, mande lo que mande
 * el cliente.
 */
app.use(['/api', '/media'], (req, res, next) => {
  if (Number(req.get('content-length') ?? 0) > bodyLimit(req.originalUrl)) return tooLarge(res);
  // IP real del lector, para el límite de peticiones y el voto único. (Back: APP_CLIENT_IP_HEADER=X-Client-IP)
  const ip = clientIp(CLIENT_IP_HEADER ? req.get(CLIENT_IP_HEADER) : undefined, req.ip);
  const protocol = req.protocol;
  const host = req.get('host') ?? '';
  for (const name of ['expect', 'forwarded', 'x-forwarded-for', 'x-forwarded-port', 'x-real-ip']) delete req.headers[name];
  req.headers['x-client-ip'] = ip;
  req.headers['x-forwarded-proto'] = protocol;
  req.headers['x-forwarded-host'] = host;
  next();
});

const makeProxy = (timeoutMs: number) => createProxyMiddleware<ExpressRequest, ExpressResponse>({
  target: API_URL,
  changeOrigin: true,
  xfwd: false,
  proxyTimeout: timeoutMs,
  timeout: timeoutMs,
  // Express quita el prefijo montado (/api) de req.url: se vuelve a poner.
  pathRewrite: (_path, req) => req.originalUrl,
  on: {
    proxyReq: (proxyReq, req, res) => {
      // Quien no declara cuánto va a enviar (envío por trozos) también tiene tope: se corta al pasarse.
      const limit = bodyLimit(req.originalUrl);
      let received = 0;
      req.on('data', (chunk: Buffer) => {
        received += chunk.length;
        if (received > limit) {
          tooLarge(res);
          proxyReq.destroy();
        }
      });
    },
    proxyRes: (proxyRes, req) => {
      // El JSON de la API se puede rastrear (ver robots.txt) pero no indexar. Las imágenes de /media sí.
      if (req.originalUrl.startsWith('/api/')) proxyRes.headers['x-robots-tag'] = 'noindex';
    },
    error: (_err, _req, res) => {
      const out = res as ExpressResponse;
      if (!out.headersSent) {
        out.status(502).type('application/problem+json').send(
          JSON.stringify({ title: 'Bad Gateway', status: 502, detail: 'El servidor de datos no responde. Inténtalo en unos segundos.' }),
        );
      }
    },
  },
});

const proxy = makeProxy(30_000);
// El asistente de IA tarda más (el modelo razona y el back puede reintentar): hasta 150 s.
const aiProxy = makeProxy(150_000);

/**
 * Direcciones de la web que tenía antes el dominio (Search Console las sigue rastreando):
 * las portadas antiguas van a la nuestra y el resto responde 410, que le dice a Google que no van a
 * volver y las quita antes que un 404.
 */
const LEGACY_HOME = /^\/(index\.(php|html?)|default\.aspx?)$/i;
const LEGACY_GONE = /^\/(content|wp-admin|wp-content|wp-includes|wp-login\.php|xmlrpc\.php|cgi-bin)(\/|$)/i;
app.use((req, res, next) => {
  if (LEGACY_HOME.test(req.path)) return res.redirect(301, '/');
  if (LEGACY_GONE.test(req.path)) {
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(410).type('text/plain').send('Esta dirección ya no existe.');
  }
  next();
});

app.use('/api/v1/admin/ai', aiProxy);
app.use('/api', proxy);
app.use('/media', proxy);

// ------------------------------------------------------------------ robots, sitemaps, RSS y llms.txt

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').setHeader('Cache-Control', 'public, max-age=3600');
  res.send(
    [
      '# Buscadores y asistentes de IA son bienvenidos: queremos que nos lean y que nos citen.',
      '# Resumen para modelos de lenguaje: ' + SITE_URL + '/llms.txt',
      'User-agent: *',
      'Allow: /',
      'Disallow: /panel',
      // La API pública no se bloquea: Google la necesita si alguna vez tiene que pintar la página con
      // JavaScript. Va marcada con X-Robots-Tag: noindex para que el JSON no salga en los resultados.
      'Disallow: /api/v1/admin/',
      'Disallow: /api/v1/auth/',
      '',
      `Sitemap: ${SITE_URL}/sitemap.xml`,
      `Sitemap: ${SITE_URL}/news-sitemap.xml`,
      '',
    ].join('\n'),
  );
});

interface ArticleItem {
  slug: string;
  title: string;
  summary: string;
  dek: string | null;
  author: string;
  publishedAt: string;
  category: { name: string; slug: string };
  imageUrl: string | null;
  imageAlt?: string | null;
}
interface PollItem {
  id: number;
  question: string;
  status: string;
  createdAt: string;
}
interface CategoryItem {
  slug: string;
  name: string;
  description?: string | null;
}
interface PageOf<T> {
  content: T[];
  totalPages: number;
}

const cache = new Map<string, { at: number; body: string }>();
const CACHE_MS = 10 * 60 * 1000;

async function cached(key: string, build: () => Promise<string>): Promise<string> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  try {
    const body = await build();
    cache.set(key, { at: Date.now(), body });
    return body;
  } catch (error) {
    if (hit) return hit.body; // si el back falla, mejor la versión anterior que un error
    throw error;
  }
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(API_URL + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return (await res.json()) as T;
}

/** Hasta 1.000 artículos (20 páginas de 50, el máximo de la API). */
async function allArticles(limit = 1000): Promise<ArticleItem[]> {
  const out: ArticleItem[] = [];
  for (let page = 0; out.length < limit; page++) {
    const data = await apiGet<PageOf<ArticleItem>>(`/api/v1/articles?page=${page}&size=50`);
    out.push(...data.content);
    if (page + 1 >= data.totalPages || !data.content.length) break;
  }
  return out.slice(0, limit);
}

/** URL absoluta para rutas del propio sitio (las imágenes vienen como /media/...). */
function absolute(pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : SITE_URL + (pathOrUrl.startsWith('/') ? '' : '/') + pathOrUrl;
}

export function xmlEscape(value: string): string {
  return value.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
}

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const body = await cached('sitemap', async () => {
      const [articles, categories, polls] = await Promise.all([
        allArticles(),
        apiGet<CategoryItem[]>('/api/v1/categories'),
        apiGet<PageOf<PollItem>>('/api/v1/polls?page=0&size=50').catch(() => ({ content: [], totalPages: 0 })),
      ]);
      const urls: string[] = [
        `<url><loc>${SITE_URL}/</loc><changefreq>hourly</changefreq></url>`,
        `<url><loc>${SITE_URL}/texto-fundacional</loc></url>`,
        `<url><loc>${SITE_URL}/quienes-somos</loc></url>`,
        `<url><loc>${SITE_URL}/como-trabajamos</loc></url>`,
        `<url><loc>${SITE_URL}/contacto</loc></url>`,
        `<url><loc>${SITE_URL}/tablon</loc><changefreq>daily</changefreq></url>`,
        `<url><loc>${SITE_URL}/encuestas</loc><changefreq>daily</changefreq></url>`,
        ...categories.map((c) => `<url><loc>${SITE_URL}/seccion/${xmlEscape(c.slug)}</loc><changefreq>daily</changefreq></url>`),
        ...articles.map((a) => {
          const image = a.imageUrl
            ? `<image:image><image:loc>${xmlEscape(absolute(a.imageUrl))}</image:loc></image:image>`
            : '';
          return `<url><loc>${SITE_URL}/articulo/${xmlEscape(a.slug)}</loc><lastmod>${xmlEscape(a.publishedAt)}</lastmod>${image}</url>`;
        }),
        ...polls.content.map((p) => `<url><loc>${SITE_URL}/encuestas/${p.id}</loc></url>`),
      ];
      return (
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
        `${urls.join('\n')}\n</urlset>\n`
      );
    });
    res.type('application/xml').setHeader('Cache-Control', 'public, max-age=600');
    res.send(body);
  } catch {
    res.status(503).type('text/plain').send('Sitemap no disponible temporalmente');
  }
});

app.get('/rss.xml', async (_req, res) => {
  try {
    const body = await cached('rss', async () => {
      const page = await apiGet<PageOf<ArticleItem>>('/api/v1/articles?page=0&size=30');
      const items = page.content
        .map((a) => {
          const link = `${SITE_URL}/articulo/${encodeURIComponent(a.slug)}`;
          return [
            '<item>',
            `<title>${xmlEscape(a.title)}</title>`,
            `<link>${link}</link>`,
            `<guid isPermaLink="true">${link}</guid>`,
            `<description>${xmlEscape(a.dek || a.summary)}</description>`,
            `<category>${xmlEscape(a.category.name)}</category>`,
            `<dc:creator>${xmlEscape(a.author)}</dc:creator>`,
            `<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>`,
            '</item>',
          ].join('');
        })
        .join('\n');
      return (
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n<channel>\n` +
        `<title>LA ACCIÓN</title>\n<link>${SITE_URL}/</link>\n` +
        `<description>Periódico independiente de pensamiento, cultura y democracia.</description>\n<language>es-ES</language>\n` +
        `<atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>\n${items}\n</channel>\n</rss>\n`
      );
    });
    // El RSS es para lectores de feeds, no una página que deba salir en Google.
    res.setHeader('X-Robots-Tag', 'noindex');
    res.type('application/rss+xml').setHeader('Cache-Control', 'public, max-age=600');
    res.send(body);
  } catch {
    res.status(503).type('text/plain').send('RSS no disponible temporalmente');
  }
});

/**
 * Sitemap de noticias (Google News): solo los artículos de las últimas 48 horas, que es lo que Google
 * lee de este formato. Ayuda a que una noticia aparezca en "Noticias" y en Discover en minutos.
 */
app.get('/news-sitemap.xml', async (_req, res) => {
  try {
    const body = await cached('news-sitemap', async () => {
      const page = await apiGet<PageOf<ArticleItem>>('/api/v1/articles?page=0&size=50');
      const since = Date.now() - 48 * 60 * 60 * 1000;
      const urls = page.content
        .filter((a) => new Date(a.publishedAt).getTime() >= since)
        .map(
          (a) =>
            `<url><loc>${SITE_URL}/articulo/${xmlEscape(a.slug)}</loc><news:news>` +
            `<news:publication><news:name>LA ACCIÓN</news:name><news:language>es</news:language></news:publication>` +
            `<news:publication_date>${xmlEscape(a.publishedAt)}</news:publication_date>` +
            `<news:title>${xmlEscape(a.title)}</news:title></news:news></url>`,
        );
      return (
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n` +
        `${urls.join('\n')}${urls.length ? '\n' : ''}</urlset>\n`
      );
    });
    res.type('application/xml').setHeader('Cache-Control', 'public, max-age=600');
    res.send(body);
  } catch {
    res.status(503).type('text/plain').send('Sitemap no disponible temporalmente');
  }
});

/** Una línea de Markdown sin saltos ni corchetes que rompan el enlace. */
function mdLine(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/[[\]]/g, '').trim();
}

/**
 * llms.txt (llmstxt.org): resumen en Markdown para buscadores con IA (ChatGPT, Perplexity, Claude,
 * Gemini...). Les dice en un vistazo qué es el periódico, quién lo hace y qué ha publicado, con enlaces.
 */
app.get('/llms.txt', async (_req, res) => {
  try {
    const body = await cached('llms', async () => {
      const [page, categories] = await Promise.all([
        apiGet<PageOf<ArticleItem>>('/api/v1/articles?page=0&size=50'),
        apiGet<CategoryItem[]>('/api/v1/categories'),
      ]);
      const date = (iso: string) => iso.slice(0, 10);
      return [
        '# LA ACCIÓN',
        '',
        '> Periódico independiente y sin ánimo de lucro de pensamiento, cultura y democracia, editado en España por ' +
          'Alberto Marín Burguillo, Ramón Ángel Nnar Okomo y Arturo Allepuz Conesa. Su línea editorial parte de una premisa: nunca ha existido ' +
          'una democracia formal en España.',
        '',
        'Todos los textos van firmados por su autor y fechados. Las encuestas son anónimas y abiertas a los lectores. ' +
          'Contacto: contacto@laaccion.com.',
        '',
        '## Sobre la publicación',
        '',
        `- [Quiénes somos](${SITE_URL}/quienes-somos): qué es LA ACCIÓN, qué defiende, de qué vive y quién la edita`,
        `- [Cómo trabajamos](${SITE_URL}/como-trabajamos): fuentes, quién firma cada texto, uso de la inteligencia artificial y correcciones`,
        `- [Texto fundacional](${SITE_URL}/texto-fundacional): declaración de principios sobre la Democracia Formal, la hegemonía cultural y la libertad política colectiva`,
        `- [Escríbenos](${SITE_URL}/contacto): publicar un texto, avisar de un error o pedir una rectificación`,
        `- [Aviso legal](${SITE_URL}/aviso-legal): titular, condiciones de uso y derecho de rectificación`,
        '',
        '## Secciones',
        '',
        ...categories.map(
          (c) => `- [${mdLine(c.name)}](${SITE_URL}/seccion/${c.slug})${c.description ? `: ${mdLine(c.description)}` : ''}`,
        ),
        `- [Encuestas](${SITE_URL}/encuestas): preguntas abiertas a los lectores y sus resultados`,
        `- [El Tablón](${SITE_URL}/tablon): convocatorias, encuentros, lecturas y propuestas`,
        '',
        '## Artículos recientes',
        '',
        ...page.content.map(
          (a) =>
            `- [${mdLine(a.title)}](${SITE_URL}/articulo/${a.slug}): ${mdLine(a.dek || a.summary)} ` +
            `(${mdLine(a.author)}, ${date(a.publishedAt)}, sección ${mdLine(a.category.name)})`,
        ),
        '',
        '## Optional',
        '',
        `- [RSS](${SITE_URL}/rss.xml): últimos artículos`,
        `- [Sitemap](${SITE_URL}/sitemap.xml): todas las páginas`,
        '',
      ].join('\n');
    });
    res.type('text/plain; charset=utf-8').setHeader('Cache-Control', 'public, max-age=600');
    res.send(body);
  } catch {
    res.status(503).type('text/plain').send('No disponible temporalmente');
  }
});

// ------------------------------------------------------------------ IndexNow (Bing, Yandex, Seznam...)

/**
 * IndexNow avisa al instante a Bing y compañía de cada artículo nuevo (Bing alimenta también la búsqueda
 * de ChatGPT y Copilot). La clave es pública por diseño: demuestra que el aviso viene de este dominio.
 */
const INDEXNOW_KEY = (env['INDEXNOW_KEY'] || '726ab23eb2fd7c43bcf1c51ec7bc1d1b').trim();

app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
  res.type('text/plain').setHeader('Cache-Control', 'public, max-age=86400');
  res.send(INDEXNOW_KEY);
});

const notified = new Set<string>();
let firstIndexNowRun = true;

export async function notifyIndexNow(): Promise<void> {
  const page = await apiGet<PageOf<ArticleItem>>('/api/v1/articles?page=0&size=20');
  const recent = Date.now() - 48 * 60 * 60 * 1000;
  const pending: string[] = [];
  for (const a of page.content) {
    const id = `${a.slug}|${a.publishedAt}`;
    if (notified.has(id)) continue;
    // Al arrancar solo se avisa de lo publicado en las últimas 48 h (no de todo el archivo en cada deploy).
    if (firstIndexNowRun && new Date(a.publishedAt).getTime() < recent) {
      notified.add(id);
      continue;
    }
    pending.push(id);
  }
  firstIndexNowRun = false;
  if (!pending.length) return;
  const urlList = [`${SITE_URL}/`, ...pending.map((id) => `${SITE_URL}/articulo/${encodeURIComponent(id.split('|')[0])}`)];
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: SITE_HOST, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList }),
    signal: AbortSignal.timeout(10_000),
  });
  // Si falla, no se marcan como enviados: se reintenta en la siguiente vuelta.
  if (res.ok) pending.forEach((id) => notified.add(id));
  console.log(`IndexNow: ${urlList.length} URL(s) -> ${res.status}`);
}

function startIndexNow(): void {
  if (!IS_PROD || env['INDEXNOW_DISABLED'] === 'true') return;
  const run = () => notifyIndexNow().catch((error) => console.warn('IndexNow:', (error as Error).message));
  setTimeout(run, 60_000).unref();
  setInterval(run, 15 * 60 * 1000).unref();
}

// ------------------------------------------------------------------ Estáticos

const staticCsp = new Map<string, string>();
function staticPageCsp(filePath: string): string {
  let csp = staticCsp.get(filePath);
  if (!csp) {
    csp = pageCsp(allScriptHashes(readFileSync(filePath, 'utf8')));
    staticCsp.set(filePath, csp);
  }
  return csp;
}

app.use(
  express.static(browserDistFolder, {
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      // Ficheros con hash en el nombre (main-AB12CD34.js): caché de un año. El resto (logos, HTML
      // prerenderizado, manifest...) se revalida para que los cambios se vean.
      if (/[.-][A-Z0-9]{8,}\.(?:js|css|woff2?)$/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (filePath.endsWith('.html')) {
        // Páginas prerenderizadas (texto fundacional, legales): misma CSP que las de SSR.
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Content-Security-Policy', staticPageCsp(filePath));
      } else {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    },
  }),
);

// ------------------------------------------------------------------ Angular SSR

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) return next();
      const headers = new Headers(response.headers);
      const isPanel = req.path === '/panel' || req.path.startsWith('/panel/');
      if (!headers.has('cache-control')) {
        // HTML vivo: caché corta en CDN; nunca en el panel ni en errores del servidor.
        headers.set(
          'Cache-Control',
          isPanel || response.status >= 500 ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        );
      }
      if (response.status === 304) {
        // «No ha cambiado» (páginas prerenderizadas): el navegador reutiliza la página que tenía, pero le cambia las
        // cabeceras por estas. Con la CSP de las respuestas que no son HTML, al recargar se quedaba sin estilos.
        const page = prerenderedPages.get(req.path.replace(/\/+$/, ''));
        if (page) headers.set('Content-Security-Policy', staticPageCsp(page));
        else res.removeHeader('Content-Security-Policy');
      }
      if (!(headers.get('content-type') ?? '').includes('text/html') || !response.body) {
        return writeResponseToNodeResponse(new Response(response.body, { status: response.status, headers }), res);
      }
      const html = await response.text();
      headers.set('Content-Security-Policy', ssrPageCsp(html, isPanel));
      headers.delete('content-length');
      return writeResponseToNodeResponse(new Response(html, { status: response.status, headers }), res);
    })
    .catch(next);
});

if (isMainModule(import.meta.url) || env['pm_id']) {
  const port = env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`LA ACCIÓN escuchando en http://localhost:${port} (API: ${API_URL})`);
  });
  startIndexNow();
}

/** Lo usa el CLI de Angular (ng serve y el prerender del build). */
export const reqHandler = createNodeRequestHandler(app);
