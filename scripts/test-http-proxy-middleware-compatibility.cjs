const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const webpack = require('webpack');
const WebpackDevServer = require('webpack-dev-server');

const requireFromServer = createRequire(require.resolve('webpack-dev-server'));
const { WebSocket, WebSocketServer } = requireFromServer('ws');

test('webpack-dev-server resolves http-proxy-middleware with both advisory fixes', () => {
  const { version } = requireFromServer('http-proxy-middleware/package.json');
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  assert.ok(match, 'Expected a stable release: ' + version);
  const [, major, minor, patch] = match.map(Number);
  assert.ok(major === 2 && (minor > 0 || patch >= 12),
    'Expected http-proxy-middleware 2.0.12 or later within v2, got ' + version);
});

test('CRACO development proxy forwards HTTP and WebSocket traffic within /api', { timeout: 15000 }, async (t) => {
  const backend = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    response.writeHead(202, { 'content-type': 'application/json', 'x-fixture': 'backend' });
    response.end(JSON.stringify({
      method: request.method,
      url: request.url,
      host: request.headers.host,
      marker: request.headers['x-fixture'],
      body: Buffer.concat(chunks).toString(),
    }));
  });
  const upstreamWebSocket = new WebSocketServer({ server: backend });
  upstreamWebSocket.on('connection', (socket, request) => {
    socket.on('message', (message) => {
      socket.send(JSON.stringify({
        url: request.url,
        host: request.headers.host,
        marker: request.headers['x-fixture'],
        message: message.toString(),
      }));
    });
  });
  t.after(() => new Promise((resolve) => {
    for (const socket of upstreamWebSocket.clients) socket.terminate();
    upstreamWebSocket.close();
    backend.close(resolve);
  }));
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening', { signal: t.signal });
  const backendHost = '127.0.0.1:' + backend.address().port;

  const previousBackend = process.env.REACT_APP_BACKEND_URL;
  const previousHealthCheck = process.env.ENABLE_HEALTH_CHECK;
  process.env.REACT_APP_BACKEND_URL = 'http://' + backendHost;
  process.env.ENABLE_HEALTH_CHECK = 'false';
  let options;
  try {
    options = require('../craco.config').devServer({
      host: '127.0.0.1', port: 0, static: false, client: false, webSocketServer: false,
    });
  } finally {
    if (previousBackend === undefined) delete process.env.REACT_APP_BACKEND_URL;
    else process.env.REACT_APP_BACKEND_URL = previousBackend;
    if (previousHealthCheck === undefined) delete process.env.ENABLE_HEALTH_CHECK;
    else process.env.ENABLE_HEALTH_CHECK = previousHealthCheck;
  }

  const compiler = webpack({ mode: 'development', entry: {}, infrastructureLogging: { level: 'none' } });
  const devServer = new WebpackDevServer(options, compiler);
  t.after(() => devServer.stop());
  await devServer.start();
  const proxyHost = '127.0.0.1:' + devServer.server.address().port;

  for (const method of ['GET', 'POST', 'PATCH']) {
    const body = method === 'GET' ? undefined : JSON.stringify({ value: method });
    const pathname = '/api/echo?tag=a%20b&tag=c';
    const response = await fetch('http://' + proxyHost + pathname, {
      method, body, headers: { 'x-fixture': 'client' }, signal: t.signal,
    });
    assert.equal(response.status, 202);
    assert.equal(response.headers.get('x-fixture'), 'backend');
    assert.deepEqual(await response.json(), {
      method, url: pathname, host: backendHost, marker: 'client', body: body || '',
    });
  }
  const unrelated = await fetch('http://' + proxyHost + '/unrelated', { signal: t.signal });
  assert.equal(unrelated.status, 404);
  await unrelated.text();

  const pathname = '/api/socket?tag=web%20socket';
  const client = new WebSocket('ws://' + proxyHost + pathname, { headers: { 'x-fixture': 'client' } });
  t.after(() => client.terminate());
  await once(client, 'open', { signal: t.signal });
  const message = once(client, 'message', { signal: t.signal });
  client.send('hello');
  const [data] = await message;
  assert.deepEqual(JSON.parse(data.toString()), {
    url: pathname, host: backendHost, marker: 'client', message: 'hello',
  });
  const closed = once(client, 'close', { signal: t.signal });
  client.close(1000);
  assert.equal((await closed)[0], 1000);
});
