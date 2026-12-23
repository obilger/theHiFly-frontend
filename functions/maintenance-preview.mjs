const STATUS_PATH = '/api/maintenance/preview-status';
const PREVIEW_TIMEOUT_MS = 2000;
const PREVIEW_HOSTNAME = /^[a-z0-9-]+\.[a-z0-9-]+\.pages\.dev$/;
const LOOPBACK = new Set(['localhost', '127.0.0.1']);
const NON_DOCUMENT_FOLDERS = ['/static/', '/assets/', '/.well-known/', '/api/'];
const NON_DOCUMENT_PATHS = new Set([
  '/api', '/static', '/assets', '/.well-known',
  '/robots.txt', '/llms.txt', '/sitemap.xml', '/sitemaps.xml',
  '/favicon.ico', '/favicon.png', '/logo192.png', '/logo512.png',
  '/apple-touch-icon.png', '/android-chrome-192x192.png', '/android-chrome-512x512.png',
  '/favicon-16x16.png', '/favicon-32x32.png', '/terminal-preview.png', '/manifest.json',
]);

const copy = {
  fr: ['Maintenance en cours', 'Le site est temporairement indisponible. Réessaie dans un instant.', 'Réessayer'],
  en: ['Maintenance in progress', 'The site is temporarily unavailable. Please try again shortly.', 'Try again'],
  de: ['Wartungsarbeiten', 'Die Website ist vorübergehend nicht verfügbar. Bitte versuche es gleich noch einmal.', 'Erneut versuchen'],
  es: ['Mantenimiento en curso', 'El sitio no está disponible temporalmente. Vuelve a intentarlo en unos instantes.', 'Volver a intentar'],
  it: ['Manutenzione in corso', 'Il sito è temporaneamente non disponibile. Riprova tra poco.', 'Riprova'],
};

const supported = code => Object.hasOwn(copy, code);

function language(request, url) {
  const explicit = url.searchParams.get('lang')?.toLowerCase();
  if (supported(explicit)) return explicit;
  const preferred = (request.headers.get('Accept-Language') || '').split(',')
    .map(entry => {
      const [tag, ...params] = entry.trim().toLowerCase().split(';');
      const q = params.find(value => value.trim().startsWith('q='));
      return [tag.split('-')[0], q ? Number(q.trim().slice(2)) : 1];
    })
    .filter(([code, weight]) => supported(code) && weight > 0 && weight <= 1)
    .sort((a, b) => b[1] - a[1]);
  return preferred[0]?.[0] ?? 'en';
}

function unavailable(request, url, diagnostic) {
  const lang = language(request, url);
  const [title, body, retry] = copy[lang];
  // All HTML is from build-time literals; never render API text or the incoming URL.
  const page = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title + '</title>' +
    '<style>html{color-scheme:light dark}body{font:1rem/1.6 system-ui;margin:0;padding:clamp(1.25rem,8vw,5rem)}' +
    'main{max-width:38rem;margin:auto}a{display:inline-block;padding-block:.5rem}</style>' +
    '<main><h1>' + title + '</h1><p>' + body + '</p><a href="/?lang=' + lang + '">' + retry + '</a></main></html>';
  return new Response(request.method === 'HEAD' ? null : page, { status: 503, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Retry-After': '60',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(LOOPBACK.has(url.hostname) ? { 'X-Maintenance-Preview-Diagnostic': diagnostic } : {}),
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  } });
}

function isPreviewHost(url, boundHost) {
  if (typeof boundHost !== 'string' || url.host !== boundHost) return false;
  if (LOOPBACK.has(url.hostname)) return url.protocol === 'http:' || url.protocol === 'https:';
  return url.protocol === 'https:' && url.port === '' && PREVIEW_HOSTNAME.test(url.hostname);
}

function statusEndpoint(origin, incoming) {
  const raw = new URL(origin);
  if (raw.href !== raw.origin + '/' || raw.username || raw.password || raw.origin === incoming.origin) {
    throw new Error('Invalid maintenance status origin');
  }
  if (raw.protocol !== 'https:' && !(raw.protocol === 'http:' && LOOPBACK.has(raw.hostname) && LOOPBACK.has(incoming.hostname))) {
    throw new Error('HTTPS required for maintenance status');
  }
  return new URL(STATUS_PATH, raw);
}

// Keep the runtime receiver: workerd's native fetch must not be invoked as a detached method.
const runtimeFetch = (input, init) => globalThis.fetch(input, init);

export async function maintenancePreview({ request, env, next }, lookup = runtimeFetch) {
  const url = new URL(request.url);
  if (env?.MAINTENANCE_EDGE_PREVIEW !== 'true' || !isPreviewHost(url, env.MAINTENANCE_PREVIEW_HOST)) return next();
  if (!['GET', 'HEAD'].includes(request.method) || NON_DOCUMENT_PATHS.has(url.pathname) ||
      NON_DOCUMENT_FOLDERS.some(prefix => url.pathname.startsWith(prefix))) return next();

  // An outage only takes the configured Preview offline. This branch cannot gate production.
  let endpoint;
  try {
    endpoint = statusEndpoint(env.MAINTENANCE_STATUS_ORIGIN, url);
  } catch {
    return unavailable(request, url, 'invalid-status-origin');
  }
  let response;
  try {
    response = await lookup(endpoint.toString(), {
      method: 'GET',
      // Older Workers runtimes support manual but not error. Only HTTP 200 is accepted below.
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
      headers: { Accept: 'application/json', 'X-Client-App': 'thehifly-app', 'User-Agent': 'theHiFly-Pages-Preview' },
    });
  } catch (error) {
    // The local diagnostic reports a fixed category, never an exception message or URL.
    const msg = typeof error?.message === 'string' ? error.message : '';
    const diagnostic = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      ? 'status-timeout'
      : /unsupported cache mode|cache.*RequestInitializerDict.*not implemented/i.test(msg)
        ? 'cache-option-unsupported' : 'status-fetch-failed';
    return unavailable(request, url, diagnostic);
  }
  if (response.status !== 200) return unavailable(request, url, 'backend-http-' + response.status);
  if (response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return unavailable(request, url, 'invalid-status-response');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    return unavailable(request, url, 'invalid-status-response');
  }
  if (data?.environment !== 'development') return unavailable(request, url, 'unexpected-environment');
  if (typeof data.maintenance_enabled !== 'boolean') return unavailable(request, url, 'invalid-status-response');
  if (data.maintenance_enabled) return unavailable(request, url, 'maintenance-enabled');
  return next();
}
