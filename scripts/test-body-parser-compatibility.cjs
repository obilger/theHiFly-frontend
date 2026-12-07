const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const { deflateSync, gzipSync } = require('node:zlib');

const requireFromDevServer = createRequire(require.resolve('webpack-dev-server'));
const express = requireFromDevServer('express');
const requireFromExpress = createRequire(requireFromDevServer.resolve('express'));
const bodyParser = requireFromExpress('body-parser');

const jsonType = 'application/json';
const formType = 'application/x-www-form-urlencoded';

async function startFixture(t) {
  const app = express();
  const echo = (request, response) => response.json(request.body);
  app.post('/json', express.json({ limit: '64b' }), echo);
  app.post('/form', express.urlencoded({ extended: true, limit: '64b', parameterLimit: 3 }), echo);
  app.post('/gzip-cleanup', (request, response, next) => {
    const pipe = request.pipe;
    request.pipe = function (destination, options) {
      response.locals.decoder = destination;
      return pipe.call(this, destination, options);
    };
    next();
  }, express.json({ limit: '64b' }), (request, response) => {
    response.json({ body: request.body, decoderDestroyed: response.locals.decoder?.destroyed });
  });
  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    response.status(error.status || 500).json({ type: error.type });
  });
  const server = createServer(app);
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening', { signal: t.signal });
  const origin = 'http://127.0.0.1:' + server.address().port;

  return async (path, body, type, encoding) => {
    const headers = { 'content-type': type };
    if (encoding) headers['content-encoding'] = encoding;
    const response = await fetch(origin + path, { method: 'POST', headers, body, signal: t.signal });
    return [response.status, await response.json()];
  };
}

test('Express exposes the parsers from a body-parser release with the compression fix', () => {
  assert.equal(express.json, bodyParser.json);
  assert.equal(express.urlencoded, bodyParser.urlencoded);
  const { version } = requireFromExpress('body-parser/package.json');
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  assert.ok(match, 'Expected a stable body-parser release: ' + version);
  const [, major, minor, patch] = match.map(Number);
  assert.ok(major === 1 && (minor > 20 || (minor === 20 && patch >= 9)),
    'Expected body-parser 1.20.9 or later within v1, got ' + version);
});

test('Express parses UTF-8 JSON, nested forms and valid compressed bodies', { timeout: 10000 }, async (t) => {
  const post = await startFixture(t);
  const fixture = { name: 'caf\u00e9' };
  const json = JSON.stringify(fixture);
  const form = 'profile%5Bname%5D=caf%C3%A9+au+lait&tag=a&tag=b';
  const expectedForm = { profile: { name: 'caf\u00e9 au lait' }, tag: ['a', 'b'] };

  assert.deepEqual(await post('/json', json, jsonType), [200, fixture]);
  assert.deepEqual(await post('/json', gzipSync(json), jsonType, 'gzip'), [200, fixture]);
  assert.deepEqual(await post('/form', form, formType), [200, expectedForm]);
  assert.deepEqual(await post('/form', deflateSync(form), formType, 'deflate'), [200, expectedForm]);
});

test('Express rejects invalid JSON, unsupported encodings and excess bytes or parameters', { timeout: 10000 }, async (t) => {
  const post = await startFixture(t);
  const oversized = JSON.stringify({ value: 'a'.repeat(65) });

  assert.deepEqual(await post('/json', '{', jsonType), [400, { type: 'entity.parse.failed' }]);
  assert.deepEqual(await post('/json', '{}', jsonType, 'unsupported'), [415, { type: 'encoding.unsupported' }]);
  assert.deepEqual(await post('/json', '{}', jsonType + '; charset=ascii'), [415, { type: 'charset.unsupported' }]);
  assert.deepEqual(await post('/json', oversized, jsonType), [413, { type: 'entity.too.large' }]);
  assert.deepEqual(await post('/json', gzipSync(oversized), jsonType, 'gzip'), [413, { type: 'entity.too.large' }]);
  assert.deepEqual(await post('/form', 'v=' + 'a'.repeat(65), formType), [413, { type: 'entity.too.large' }]);
  assert.deepEqual(await post('/form', 'a=1&b=2&c=3&d=4', formType), [413, { type: 'parameters.too.many' }]);
});

test('Express releases the gzip decoder before forwarding a valid request', { timeout: 10000 }, async (t) => {
  const post = await startFixture(t);
  const body = { message: 'hello' };
  assert.deepEqual(await post('/gzip-cleanup', gzipSync(JSON.stringify(body)), jsonType, 'gzip'),
    [200, { body, decoderDestroyed: true }]);
});
