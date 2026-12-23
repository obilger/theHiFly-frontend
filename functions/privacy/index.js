// Return a language-specific, pre-rendered privacy document at the edge.
const SUPPORTED_LANGUAGES = new Set(['fr', 'de', 'es', 'it']);
const CSP = 'Content-Security-Policy';
const CSP_BASELINE = "base-uri 'self'; object-src 'none'; frame-ancestors 'self'";

function useBaseline(headers) {
  // A Pages Function must set its own header. Keep any stricter upstream policy.
  const existing = headers.get(CSP);
  if (!existing) headers.set(CSP, CSP_BASELINE);
  else if (existing !== CSP_BASELINE) headers.append(CSP, CSP_BASELINE);
}

export async function onRequest(context) {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next();
  const url = new URL(request.url);
  const lang = (url.searchParams.get('lang') || '').toLowerCase();
  if (!SUPPORTED_LANGUAGES.has(lang)) {
    const response = await context.next();
    if (!response.ok || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('Content-Type') || '')) return response;
    const headers = new Headers(response.headers);
    useBaseline(headers);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }

  // Pages serves HTML at extensionless routes and redirects ".html" paths.
  // Fetch the public static document directly; do not forward cookies or
  // invoke the Functions routing chain again.
  const assetUrl = new URL('/privacy/locales/' + lang, url);
  const response = await context.env.ASSETS.fetch(new Request(assetUrl.toString(), { method: request.method }));
  if (!response.ok || !/^text\/html(?:\s*;|$)/i.test(response.headers.get('Content-Type') || '')) return response;
  const headers = new Headers(response.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Content-Language', lang);
  headers.set('Cache-Control', 'public, max-age=300');
  useBaseline(headers);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
