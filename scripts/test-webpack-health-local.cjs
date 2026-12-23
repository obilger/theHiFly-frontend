const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const setup = require('../plugins/health-check/health-endpoints');

function get(path, host, socket, headers, healthy = true) {
  const handlers = new Map();
  setup({ options: { host }, app: { get: (name, handler) => handlers.set(name, handler) } }, {
    getStatus: () => ({ errors: [{ stack: 'fixture-only-stack' }], isHealthy: healthy }),
    getSimpleStatus: () => ({ isHealthy: healthy }),
  });
  const result = { status: 200 };
  const res = {
    status(code) { result.status = code; return this; },
    set(name, value) { result[name] = value; return this; },
    send(value) { result.body = value; return this; },
    json(value) { result.body = value; return this; },
  };
  handlers.get(path)({ socket, headers, ip: '127.0.0.1' }, res);
  return result;
}

test('health exposes a minimal status only', () => {
  const healthy = get('/health', '0.0.0.0', { remoteAddress: '192.0.2.4' });
  assert.equal(healthy.status, 200);
  assert.deepEqual(healthy.body, { status: 'healthy' });
  const failing = get('/health', '0.0.0.0', { remoteAddress: '192.0.2.4' }, {}, false);
  assert.equal(failing.status, 503);
  assert.deepEqual(failing.body, { status: 'unhealthy' });
});

test('detail routes use only a private listener and actual loopback socket', () => {
  const loopback = { localAddress: '127.0.0.1', remoteAddress: '::ffff:127.0.0.1' };
  const result = get('/health/errors', '127.0.0.1', loopback);
  assert.equal(result.status, 200);
  assert.equal(result['Cache-Control'], 'no-store');
  assert.equal(result.body.errors[0].stack, 'fixture-only-stack');
  assert.equal(get('/health/details', '::1', { localAddress: '::1', remoteAddress: '::1' }).status, 200);
  for (const path of ['/health/details', '/health/stats', '/health/errors']) {
    assert.equal(get(path, '0.0.0.0', loopback).status, 404);
    assert.deepEqual(get(path, '127.0.0.1', { ...loopback, remoteAddress: '192.0.2.2' },
      { 'x-forwarded-for': '127.0.0.1', forwarded: 'for=127.0.0.1' }),
      { status: 404, body: 'Not found' });
    assert.equal(get(path, '127.0.0.1', undefined).status, 404);
  }
});

test('health is opt-in and registered only in development', () => {
  for (const [mode, flag, expected] of [['development', 'false', false],
    ['production', 'true', false], ['development', 'true', true]]) {
    const configPath = path.resolve(__dirname, '../craco.config.js');
    const configRequire = createRequire(configPath);
    const moduleRef = { exports: {} };
    vm.runInNewContext(fs.readFileSync(configPath, 'utf8'), {
      __dirname: path.dirname(configPath),
      process: { env: { NODE_ENV: mode, ENABLE_HEALTH_CHECK: flag } },
      require(id) {
        if (id === 'fs') return { existsSync: (file) => file.endsWith('.env.' + mode) };
        if (id === 'react-scripts/config/env') return {};
        return configRequire(id);
      },
      module: moduleRef,
    });
    const config = moduleRef.exports;
    const plugins = [];
    config.webpack.configure({ plugins });
    assert.equal(plugins.length === 1, expected);
    const app = { get() {} };
    const dev = config.devServer({ host: '127.0.0.1' });
    assert.equal(typeof dev.setupMiddlewares === 'function', expected);
    if (expected) dev.setupMiddlewares([], { app, options: { host: dev.host } });
  }
});
