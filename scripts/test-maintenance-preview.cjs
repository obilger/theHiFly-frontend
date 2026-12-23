const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const mod = import('../functions/maintenance-preview.mjs');
const host = 'branch-test.thehifly-preview.pages.dev';
const production = 'https://thehifly.com';
const origin = 'https://dev-api.example.test';
const bindings = {
  MAINTENANCE_EDGE_PREVIEW: 'true', MAINTENANCE_PREVIEW_HOST: host, MAINTENANCE_STATUS_ORIGIN: origin,
};
const valid = (enabled, env = 'development') => Response.json({ environment: env, maintenance_enabled: enabled });

async function run({ url = 'https://' + host + '/chart', env = bindings, reply = () => valid(false), method = 'GET', headers } = {}) {
  const { maintenancePreview } = await mod;
  const calls = [];
  let passed = 0;
  const result = await maintenancePreview({
    request: new Request(url, { method, headers }), env,
    next: async () => { passed++; return new Response('normal page'); },
  }, async (...args) => { calls.push(args); return reply(); });
  return { result, calls, passed };
}

test('prod, the root pages.dev host and unconfigured or nonmatching previews are untouched', async () => {
  for (const opts of [
    { url: production + '/chart', env: { ...bindings, MAINTENANCE_PREVIEW_HOST: 'thehifly.com' } },
    { url: 'https://thehifly-preview.pages.dev/', env: { ...bindings, MAINTENANCE_PREVIEW_HOST: 'thehifly-preview.pages.dev' } },
    { url: 'https://another.thehifly-preview.pages.dev/' },
    { env: undefined, url: production },
    { env: {} }, { env: { ...bindings, MAINTENANCE_EDGE_PREVIEW: 'false' } },
  ]) {
    const { passed, calls } = await run(opts);
    assert.equal(passed, 1);
    assert.equal(calls.length, 0);
  }
});

test('open preview serves the normal page after exactly one credential-free status request', async () => {
  const { result, calls, passed } = await run({
    headers: { Cookie: 'sample=fixture', Authorization: 'Bearer fixture', 'X-Bypass-Token': 'fixture' },
  });
  assert.equal(passed, 1);
  assert.equal(await result.text(), 'normal page');
  assert.equal(calls.length, 1);
  const [url, opts] = calls[0];
  assert.equal(url, origin + '/api/maintenance/preview-status');
  assert.equal(opts.redirect, 'manual');
  assert.equal(opts.cache, 'no-store');
  assert.ok(opts.signal instanceof AbortSignal);
  assert.deepEqual(Object.keys(opts.headers).sort(), ['Accept', 'User-Agent', 'X-Client-App']);
});

test('closed Preview serves local HTML and safe 503 headers even for HEAD and without browser headers', async () => {
  for (const suffix of ['/', '/chart', '/pricing/', '/auth/callback', '/index.html', '/support/index.html']) {
    const { result, passed } = await run({ url: 'https://' + host + suffix + '?lang=fr', reply: () => valid(true) });
    assert.equal(passed, 0);
    assert.equal(result.status, 503);
    assert.match(await result.text(), /Maintenance en cours/);
    assert.equal(result.headers.get('Cache-Control'), 'no-store');
    assert.equal(result.headers.get('Retry-After'), '60');
    assert.match(result.headers.get('X-Robots-Tag'), /noindex/);
    assert.equal(result.headers.get('Set-Cookie'), null);
  }
  const { result } = await run({ method: 'HEAD', reply: () => valid(true) });
  assert.equal(result.status, 503);
  assert.equal(await result.text(), '');
});

test('Preview fails closed on unstable or unconfirmed status', async () => {
  for (const reply of [
    () => { throw Error('internal fixture'); },
    () => new Response('not json', { status: 200 }),
    () => new Response('{', { headers: { 'Content-Type': 'application/json' } }),
    () => new Response(null, { status: 503 }),
    () => Response.json({ environment: 'development' }),
    () => valid('false'), () => valid(false, 'production'),
  ]) {
    const { result, passed } = await run({ reply });
    assert.equal(passed, 0);
    assert.equal(result.status, 503);
    assert.doesNotMatch(await result.text(), /internal fixture/);
  }
  for (const invalid of ['', 'http://dev-api.example.test', origin + '/path', 'https://' + host]) {
    const { result, calls } = await run({ env: { ...bindings, MAINTENANCE_STATUS_ORIGIN: invalid } });
    assert.equal(result.status, 503);
    assert.equal(calls.length, 0);
  }
});

test('static assets and API paths stay outside the HTML pilot', async () => {
  for (const suffix of ['/static/js/main.js', '/api/health', '/.well-known/assetlinks.json', '/robots.txt', '/favicon.ico']) {
    const { passed, calls } = await run({ url: 'https://' + host + suffix });
    assert.equal(passed, 1);
    assert.equal(calls.length, 0);
  }
  const routeConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/_routes.json'), 'utf8'));
  assert.ok(routeConfig.exclude.includes('/static/*'));
  assert.ok(routeConfig.exclude.includes('/api/*'));
  assert.ok(routeConfig.exclude.includes('/.well-known/*'));
});

test('locale offers five translations and supports browser preferences', async () => {
  for (const code of ['fr','en','de','es','it']) {
    const { result } = await run({ url: 'https://' + host + '/?lang=' + code, reply: () => valid(true) });
    assert.match(await result.text(), new RegExp('<html lang="' + code + '"'));
  }
  const { result } = await run({ headers: { 'Accept-Language': 'fr;q=0,en;q=0.1,it-IT;q=0.9' }, reply: () => valid(true) });
  assert.match(await result.text(), /<html lang="it"/);
});

test('a local Preview may use local HTTP on a separate port', async () => {
  const { passed, calls } = await run({
    url: 'http://localhost:8788/chart',
    env: { ...bindings, MAINTENANCE_PREVIEW_HOST: 'localhost:8788', MAINTENANCE_STATUS_ORIGIN: 'http://localhost:8000' },
  });
  assert.equal(passed, 1);
  assert.equal(calls[0][0], 'http://localhost:8000/api/maintenance/preview-status');
});

test('only loopback Preview gets bounded diagnostics without URLs or exception text', async () => {
  const local = {
    url: 'http://localhost:8788/chart',
    env: { ...bindings, MAINTENANCE_PREVIEW_HOST: 'localhost:8788', MAINTENANCE_STATUS_ORIGIN: 'http://127.0.0.1:8000' },
  };
  const lookup = [
    [() => valid(true), 'maintenance-enabled'],
    [() => valid(false, 'production'), 'unexpected-environment'],
    [() => new Response(null, { status: 404 }), 'backend-http-404'],
    [() => new Response(null, { status: 503 }), 'backend-http-503'],
    [() => Response.json({ environment: 'development' }), 'invalid-status-response'],
    [() => { throw new Error('test internal URL and value'); }, 'status-fetch-failed'],
    [() => { throw new DOMException('test details', 'TimeoutError'); }, 'status-timeout'],
    [() => { throw new TypeError("The 'cache' field on 'RequestInitializerDict' is not implemented."); }, 'cache-option-unsupported'],
  ];
  for (const [reply, expected] of lookup) {
    const { result, passed } = await run({ ...local, reply });
    assert.equal(passed, 0);
    assert.equal(result.status, 503);
    assert.equal(result.headers.get('X-Maintenance-Preview-Diagnostic'), expected);
    assert.doesNotMatch(await result.text(), /test internal|127\.0\.0\.1/);
  }
  const bad = await run({ ...local, env: { ...local.env, MAINTENANCE_STATUS_ORIGIN: '' } });
  assert.equal(bad.result.headers.get('X-Maintenance-Preview-Diagnostic'), 'invalid-status-origin');
  assert.equal(bad.calls.length, 0);
  const hosted = await run({ reply: () => valid(true) });
  assert.equal(hosted.result.headers.get('X-Maintenance-Preview-Diagnostic'), null);
});

test('the real Worker invocation preserves the native fetch receiver', async t => {
  const { maintenancePreview } = await mod;
  const nativeFetch = t.mock.method(globalThis, 'fetch', async function (url, options) {
    'use strict';
    if (this !== globalThis) throw new TypeError('Illegal invocation');
    assert.equal(url, origin + '/api/maintenance/preview-status');
    assert.equal(options.redirect, 'manual');
    return valid(false);
  });
  const result = await maintenancePreview({
    request: new Request('https://' + host + '/chart'), env: bindings,
    next: async () => new Response('normal page'),
  });
  assert.equal(nativeFetch.mock.callCount(), 1);
  assert.equal(result.status, 200);
  assert.equal(await result.text(), 'normal page');
});

test('Wrangler without fetch_redirect_error still rejects a redirect without following it', async () => {
  const { result, calls, passed } = await run({
    url: 'http://localhost:8788/chart',
    env: { ...bindings, MAINTENANCE_PREVIEW_HOST: 'localhost:8788', MAINTENANCE_STATUS_ORIGIN: 'http://127.0.0.1:8000' },
    reply: () => new Response(null, { status: 302, headers: { Location: 'https://fixture.example.test/' } }),
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].redirect, 'manual');
  assert.equal(passed, 0);
  assert.equal(result.status, 503);
  assert.equal(result.headers.get('Location'), null);
  assert.equal(result.headers.get('X-Maintenance-Preview-Diagnostic'), 'backend-http-302');
});
