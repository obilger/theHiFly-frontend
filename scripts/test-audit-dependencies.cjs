const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createRequire } = require('node:module');
const fs = require('node:fs');
const path = require('node:path');

// Check the installed dependency of each consumer, including nested copies.
function resolvedPackage(consumer, name) {
  const local = createRequire(consumer);
  const entry = local.resolve(name);
  for (let dir = path.dirname(entry); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const file = path.join(dir, 'package.json');
    if (!fs.existsSync(file)) continue;
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (pkg.name === name) return { entry, version: pkg.version };
  }
  throw new Error('Missing package metadata for ' + name);
}

test('Recharts resolves a patched es-toolkit and can load its chart components', () => {
  const charts = require.resolve('recharts');
  const toolkit = resolvedPackage(charts, 'es-toolkit');
  const [major, minor, patch] = toolkit.version.split('.').map(Number);
  assert.ok(major === 1 && (minor > 53 || (minor === 53 && patch >= 1)), toolkit.version);
  assert.ok(require('recharts').LineChart);
});

test('SVG and terminal formatting use patched domutils through their actual adapters', () => {
  for (const [owner, parser] of [['svgo', 'css-select'], ['renderkid', 'css-select'], ['renderkid', 'htmlparser2']]) {
    const adapter = resolvedPackage(require.resolve(owner), parser);
    const dom = resolvedPackage(adapter.entry, 'domutils');
    const [major, minor] = dom.version.split('.').map(Number);
    assert.ok(major === 4 && minor >= 1, owner + '/' + parser + ': ' + dom.version);
  }
  const RenderKid = require('renderkid');
  const renderer = new RenderKid();
  renderer.style({ 'ul li': { display: 'block' } });
  assert.match(renderer.render('<ul><li>alpha</li><li>beta</li></ul>', false), /alpha[\s\S]*beta/);
  const svg = require('svgo').optimize('<svg xmlns="http://www.w3.org/2000/svg"><style>path {fill:red}</style><path d="M0 0h10v10Z"/></svg>');
  assert.doesNotMatch(svg.data, /<style/);
  assert.match(svg.data, /fill(?::red|="red")/);
});
