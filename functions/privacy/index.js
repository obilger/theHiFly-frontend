// Return a language-specific, pre-rendered privacy document at the edge.
const SUPPORTED_LANGUAGES = new Set(['fr', 'de', 'es', 'it']);
export async function onRequest(context) {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next();
  const url = new URL(request.url);
  const lang = (url.searchParams.get('lang') || '').toLowerCase();
  if (!SUPPORTED_LANGUAGES.has(lang)) return context.next();

  const assetUrl = new URL('/privacy/locales/' + lang + '.html', url);
  const response = await context.next({ request: new Request(assetUrl.toString(), request) });
  if (!response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Content-Language', lang);
  headers.set('Cache-Control', 'public, max-age=300');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
