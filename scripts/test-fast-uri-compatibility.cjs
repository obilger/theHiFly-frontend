const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const requireFromAjv = createRequire(require.resolve('ajv'));
const uri = requireFromAjv('fast-uri');
const Ajv = require('ajv');

test('Ajv resolves a fast-uri release with the advisory fixes', () => {
  const { version } = requireFromAjv('fast-uri/package.json');
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  assert.ok(match, 'Expected a stable fast-uri release: ' + version);
  const [, major, minor, patch] = match.map(Number);
  assert.ok(major === 3 && (minor > 1 || (minor === 1 && patch >= 9)),
    'Expected fast-uri 3.1.9 or later within v3, got ' + version);
});

test('fast-uri resolves and round-trips standard schema identifiers', () => {
  const base = 'https://schemas.example.test/config/root.json';
  const target = 'https://schemas.example.test/config/field.json#value';
  assert.equal(uri.resolve(base, 'field.json#value'), target);
  assert.equal(uri.serialize(uri.parse(target)), target);
});

test('Ajv resolves relative schema references and rejects invalid values', () => {
  const ajv = new Ajv();
  ajv.addSchema({
    $id: 'https://schemas.example.test/config/field.json',
    type: 'string',
    minLength: 2,
  });
  const validate = ajv.compile({
    $id: 'https://schemas.example.test/config/root.json',
    $ref: 'field.json',
  });
  assert.equal(validate('ok'), true);
  assert.equal(validate('x'), false);
  assert.equal(validate(42), false);
  assert.throws(() => ajv.compile({
    $id: 'https://schemas.example.test/config/missing.json',
    $ref: 'unknown.json',
  }), /can't resolve reference/);
});
