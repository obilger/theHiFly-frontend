const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');

const requireFromReactScripts = createRequire(require.resolve('react-scripts/package.json'));
const loaderPath = requireFromReactScripts.resolve('resolve-url-loader');
const requireFromUrlLoader = createRequire(loaderPath);
const postcss = require('postcss');
const tailwindcss = require('tailwindcss');
const autoprefixer = require('autoprefixer');

const consumers = [
  ['react-scripts', requireFromReactScripts],
  ['resolve-url-loader', requireFromUrlLoader],
  ...['tailwindcss', 'autoprefixer', 'postcss-loader', 'css-loader'].map((name) => [
    name, createRequire(require.resolve(name)),
  ]),
];

test('all CSS build consumers resolve a patched PostCSS 8 release', () => {
  for (const [name, requireFromConsumer] of consumers) {
    const { version } = requireFromConsumer('postcss/package.json');
    const match = /^8\.(\d+)\.(\d+)$/.exec(version);
    assert.ok(match, name + ' resolved PostCSS ' + version + ' outside v8');
    const [, minor, patch] = match.map(Number);
    assert.ok(minor > 5 || (minor === 5 && patch >= 23),
      name + ' resolved PostCSS ' + version + ' below 8.5.23');
  }
  assert.equal(requireFromReactScripts('resolve-url-loader/package.json').version, '5.0.0');
});

test('Tailwind and Autoprefixer generate rules and retain an explicit source map', async () => {
  const result = await postcss([
    tailwindcss({ content: [{ raw: '<div class="underline"></div>', extension: 'html' }] }),
    autoprefixer({ overrideBrowserslist: ['Safari 8'] }),
  ]).process('@tailwind utilities;\n.demo { user-select: none }', {
    from: 'fixture.css', to: 'output.css', map: { inline: false, annotation: false, prev: false },
  });

  assert.match(result.css, /\.underline\s*\{[^}]*text-decoration-line:\s*underline/);
  assert.match(result.css, /-webkit-user-select:\s*none/);
  assert.deepEqual(result.map.toJSON().sources, ['fixture.css']);
});

test('resolve-url-loader rebases an asset URL from a Sass source map', { timeout: 5000 }, async () => {
  const rootContext = path.resolve(__dirname, '..');
  const resourcePath = path.join(rootContext, 'fixture.scss');
  const { SourceMapGenerator } = requireFromUrlLoader('source-map');
  const incoming = new SourceMapGenerator({ file: 'fixture.css' });
  incoming.addMapping({
    generated: { line: 1, column: 0 },
    original: { line: 1, column: 0 },
    source: __filename,
  });

  const [css, map] = await new Promise((resolve, reject) => {
    const done = (error, content, outputMap) => error ? reject(error) : resolve([content, outputMap]);
    require(loaderPath).call({
      resourcePath,
      rootContext,
      context: rootContext,
      fs,
      sourceMap: true,
      getOptions: () => ({}),
      cacheable() {},
      emitError: reject,
      emitWarning: reject,
      async: () => done,
    }, '.example { background: url(./test-postcss-compatibility.cjs) }', incoming.toJSON());
  });

  assert.match(css, /url\(["']?(?:\.\/)?scripts\/test-postcss-compatibility\.cjs/);
  assert.ok(map.sources.some((source) => source.endsWith('/test-postcss-compatibility.cjs')));
});
