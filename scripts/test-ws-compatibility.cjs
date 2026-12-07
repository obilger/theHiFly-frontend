const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const requireFromJestEnvironment = createRequire(require.resolve('jest-environment-jsdom'));
const consumers = [
  ['jsdom', createRequire(requireFromJestEnvironment.resolve('jsdom')), 7, 5, 14],
  ['webpack-dev-server', createRequire(require.resolve('webpack-dev-server')), 8, 23, 0],
];

for (const [name, requireFromConsumer, major, minor, patch] of consumers) {
  const WebSocket = requireFromConsumer('ws');

  test(name + ' resolves a ws release with the automatic pong fix', () => {
    const { version } = requireFromConsumer('ws/package.json');
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    assert.ok(match, 'Expected a stable ws release: ' + version);
    const [, actualMajor, actualMinor, actualPatch] = match.map(Number);
    assert.ok(
      actualMajor === major && (actualMinor > minor || (actualMinor === minor && actualPatch >= patch)),
      'Expected at least ' + [major, minor, patch].join('.') + ' within this major, got ' + version,
    );
  });

  test(name + ' ws bounds pending automatic pongs by default', async (t) => {
    const server = new WebSocket.Server({ noServer: true });
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const limit = server.options.maxPendingAutoPongs;
    assert.ok(Number.isSafeInteger(limit) && limit > 0, 'Expected a finite positive default pong limit');
  });

  test(name + ' ws handles data, ping/pong, clean close and a rejected handshake', { timeout: 10000 }, async (t) => {
    const server = new WebSocket.Server({ host: '127.0.0.1', port: 0, path: '/socket' });
    const clients = new Set();
    t.after(() => new Promise((resolve, reject) => {
      for (const client of clients) client.terminate();
      for (const peer of server.clients) peer.terminate();
      server.close((error) => error ? reject(error) : resolve());
    }));
    await once(server, 'listening', { signal: t.signal });
    const origin = 'ws://127.0.0.1:' + server.address().port;

    const connection = once(server, 'connection', { signal: t.signal });
    const client = new WebSocket(origin + '/socket');
    clients.add(client);
    await once(client, 'open', { signal: t.signal });
    const [peer] = await connection;

    const inbound = once(peer, 'message', { signal: t.signal });
    client.send('hello');
    assert.equal((await inbound)[0].toString(), 'hello');
    const outbound = once(client, 'message', { signal: t.signal });
    peer.send(Buffer.from([0, 42, 255]));
    assert.deepEqual((await outbound)[0], Buffer.from([0, 42, 255]));

    const pong = once(client, 'pong', { signal: t.signal });
    client.ping('keepalive');
    assert.equal((await pong)[0].toString(), 'keepalive');

    const clientClosed = once(client, 'close', { signal: t.signal });
    const peerClosed = once(peer, 'close', { signal: t.signal });
    client.close(1000, 'finished');
    for (const [code, reason] of await Promise.all([clientClosed, peerClosed])) {
      assert.equal(code, 1000);
      assert.equal(reason.toString(), 'finished');
    }

    const rejected = new WebSocket(origin + '/elsewhere');
    clients.add(rejected);
    const rejection = once(rejected, 'error', { signal: t.signal });
    const rejectedClose = new Promise((resolve) => rejected.once('close', resolve));
    assert.match((await rejection)[0].message, /Unexpected server response: 400/);
    assert.equal(await rejectedClose, 1006);
    assert.equal(server.clients.size, 0);
  });
}
