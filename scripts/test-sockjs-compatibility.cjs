const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createServer } = require('node:http');
const { test } = require('node:test');
const sockjs = require('sockjs');

async function startServer(t) {
  const server = createServer((request, response) => response.writeHead(404).end());
  const sockets = new Set();
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });

  // Shorten the grace period for polling sessions after the client disconnects.
  const endpoint = sockjs.createServer({ disconnect_delay: 1000, log() {} });
  endpoint.on('connection', (connection) => {
    connection.write('welcome');
    connection.on('data', (message) => {
      if (message === 'finish') {
        connection.close(3000, 'finished');
      } else {
        connection.write('echo: ' + message);
      }
    });
  });
  endpoint.installHandlers(server, { prefix: '/sockjs' });
  t.after(() => new Promise((resolve) => {
    for (const socket of sockets) socket.destroy();
    server.close(resolve);
  }));

  const ready = once(server, 'listening', { signal: t.signal });
  server.listen(0, '127.0.0.1');
  await ready;
  return 'http://127.0.0.1:' + server.address().port + '/sockjs';
}

function assertMessage(frame, expected) {
  assert.equal(frame[0], 'a');
  assert.deepEqual(JSON.parse(frame.slice(1)), [expected]);
}

test('SockJS WebSocket opens, exchanges messages and closes cleanly', { timeout: 10000 }, async (t) => {
  const url = await startServer(t);
  const client = new WebSocket(url.replace('http:', 'ws:') + '/001/websocket-session/websocket');
  t.after(() => {
    if (client.readyState < WebSocket.CLOSING) client.close();
  });
  const frames = [];
  let receive = new AbortController();
  client.addEventListener('message', (event) => {
    frames.push(event.data);
    receive.abort();
  });
  async function nextFrame() {
    while (!frames.length) {
      await once(receive.signal, 'abort', { signal: t.signal });
      receive = new AbortController();
    }
    return frames.shift();
  }

  await once(client, 'open', { signal: t.signal });
  assert.equal(await nextFrame(), 'o');
  assertMessage(await nextFrame(), 'welcome');
  client.send(JSON.stringify(['hello']));
  assertMessage(await nextFrame(), 'echo: hello');

  const closed = once(client, 'close', { signal: t.signal });
  client.send(JSON.stringify(['finish']));
  assert.equal(await nextFrame(), 'c[3000,"finished"]');
  const [event] = await closed;
  assert.equal(event.wasClean, true);
  // SockJS carries the application close reason in the frame and closes the WebSocket normally.
  assert.equal(event.code, 1000);
});

async function post(url, signal, message) {
  const body = message === undefined ? undefined : JSON.stringify([message]);
  return fetch(url, { method: 'POST', signal, body });
}

test('SockJS XHR polling opens, exchanges messages and closes', { timeout: 10000 }, async (t) => {
  const url = await startServer(t) + '/001/polling-session';
  async function poll() {
    const response = await post(url + '/xhr', t.signal);
    assert.equal(response.status, 200);
    return (await response.text()).trim();
  }
  async function send(message) {
    const response = await post(url + '/xhr_send', t.signal, message);
    assert.equal(response.status, 204);
  }

  assert.equal(await poll(), 'o');
  assertMessage(await poll(), 'welcome');
  await send('hello');
  assertMessage(await poll(), 'echo: hello');
  await send('finish');
  assert.equal(await poll(), 'c[3000,"finished"]');
});

test('SockJS XHR streaming opens, exchanges messages and closes', { timeout: 10000 }, async (t) => {
  const url = await startServer(t) + '/001/streaming-session';
  const response = await post(url + '/xhr_streaming', t.signal);
  assert.equal(response.status, 200);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  async function nextLine() {
    while (!buffer.includes('\n')) {
      const { done, value } = await reader.read();
      assert.equal(done, false, 'stream ended before the expected frame');
      buffer += value;
    }
    const newline = buffer.indexOf('\n');
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    return line;
  }

  assert.match(await nextLine(), /^h{2048}$/);
  assert.equal(await nextLine(), 'o');
  assertMessage(await nextLine(), 'welcome');
  assert.equal((await post(url + '/xhr_send', t.signal, 'hello')).status, 204);
  assertMessage(await nextLine(), 'echo: hello');
  assert.equal((await post(url + '/xhr_send', t.signal, 'finish')).status, 204);
  assert.equal(await nextLine(), 'c[3000,"finished"]');
});

test('SockJS advertises WebSocket and rejects an unknown session or transport', { timeout: 10000 }, async (t) => {
  const url = await startServer(t);
  const info = await fetch(url + '/info', { signal: t.signal });
  assert.equal(info.status, 200);
  assert.equal((await info.json()).websocket, true);
  const unknown = await post(url + '/001/missing-session/xhr_send', t.signal, 'hello');
  assert.equal(unknown.status, 404);
  await unknown.text();
  const unsupported = await fetch(url + '/001/missing-session/unknown', { signal: t.signal });
  assert.equal(unsupported.status, 404);
  await unsupported.text();
});
