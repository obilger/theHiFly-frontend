const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');

const source = path.join(__dirname, '../functions/privacy/index.js');
const headersFile = path.join(__dirname, '../public/_headers');
const header = 'Content-Security-Policy';
const policy = "base-uri 'self'; object-src 'none'; frame-ancestors 'self'";

async function handler() {
  const script = await fs.readFile(source);
  return (await import('data:text/javascript;base64,' + script.toString('base64'))).onRequest;
}

test('localized GET and HEAD preserve the document contract and add CSP', async () => {
  const onRequest = await handler();
  for (const [locale, method] of [['fr', 'GET'], ['de', 'HEAD'], ['es', 'GET'], ['it', 'GET']]) {
    const request = new Request('https://fixture.invalid/privacy/?lang=' + locale, { method, headers: { cookie: 'fixture=only' } });
    const result = await onRequest({ request,
      next() { assert.fail('Localized pages use the internal static ASSETS binding'); },
      env: { ASSETS: { fetch(asset) {
        assert.ok(asset instanceof Request, 'Pages ASSETS.fetch takes a Request');
        assert.equal(new URL(asset.url).pathname, '/privacy/locales/' + locale);
        assert.equal(new URL(asset.url).search, '');
        assert.equal(asset.method, method);
        assert.equal(asset.headers.has('cookie'), false);
        return new Response(method === 'HEAD' ? null : '<p>fixture</p>',
          { headers: { 'content-type': 'text/html' } });
      }}},
    });
    assert.equal(result.headers.get(header), policy);
    assert.equal(result.headers.get('Content-Type'), 'text/html; charset=utf-8');
    assert.equal(result.headers.get('Content-Language'), locale);
    assert.equal(result.headers.get('Cache-Control'), 'public, max-age=300');
    assert.equal(await result.text(), method === 'HEAD' ? '' : '<p>fixture</p>');
  }
});

test('default HTML adds the same baseline without replacing other policies', async () => {
  const onRequest = await handler();
  const request = new Request('https://fixture.invalid/privacy/');
  for (const [existing, expected] of [['', policy], [policy, policy], ["script-src 'self'", "script-src 'self', " + policy]]) {
    const headers = { 'content-type': 'text/html', 'cache-control': 'no-cache' };
    if (existing) headers[header] = existing;
    const result = await onRequest({ request, next: () => new Response('<p>fixture</p>', { headers }) });
    assert.equal(result.headers.get(header), expected);
    assert.equal(result.headers.get('cache-control'), 'no-cache');
    assert.equal(await result.text(), '<p>fixture</p>');
  }
  const headers = await fs.readFile(headersFile, 'utf8');
  assert.equal(headers.split(/\r?\n/).find(line => line.trim().startsWith(header + ':')).trim(), header + ': ' + policy);
});

test('non-HTML, error and unsupported methods are passed through', async () => {
  const onRequest = await handler();
  for (const [suffix, method, status, type] of [
    ['', 'GET', 200, 'application/json'], ['?lang=fr', 'GET', 404, 'text/html'],
    ['?lang=de', 'GET', 200, 'application/json'], ['?lang=it', 'HEAD', 308, 'text/html'],
    ['', 'GET', 302, 'text/html'], ['?lang=fr', 'POST', 200, 'text/html']
  ]) {
    const request = new Request('https://fixture.invalid/privacy/' + suffix, { method });
    const upstream = new Response(method === 'HEAD' ? null : '{}', { status, headers: { 'Content-Type': type } });
    assert.equal(await onRequest({ request, next: () => upstream, env: { ASSETS: { fetch: () => upstream } } }), upstream);
    assert.equal(upstream.headers.get(header), null);
  }
});
