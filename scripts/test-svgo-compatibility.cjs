const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const { transformSync } = require('@babel/core');
const postcss = require('postcss');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const requireFromReactScripts = createRequire(require.resolve('react-scripts/package.json'));
const loaderPath = requireFromReactScripts.resolve('@svgr/webpack');
const requireFromLoader = createRequire(loaderPath);
const requireFromSvgr = createRequire(requireFromLoader.resolve('@svgr/plugin-svgo'));
const requireFromCssPlugin = createRequire(require.resolve('postcss-svgo'));
const { optimize } = requireFromCssPlugin('svgo');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 20 10">
  <!-- Remove this comment while optimizing. -->
  <defs>
    <linearGradient id="gradient"><stop stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>
    <mask id="mask"><rect width="15" height="10" fill="white"/></mask>
  </defs>
  <rect x="1" width="19" height="10" fill="url(#gradient)" mask="url(#mask)" />
</svg>`;

function assertSvgGeometry(markup) {
  assert.match(markup, /\bwidth="40"/);
  assert.match(markup, /\bheight="20"/);
  assert.match(markup, /\bviewBox="0 0 20 10"/);
  const gradient = /<linearGradient\b[^>]*\bid="([^"]+)"/.exec(markup);
  const mask = /<mask\b[^>]*\bid="([^"]+)"/.exec(markup);
  assert.ok(gradient && mask, 'Expected a gradient and a mask');
  assert.ok(markup.includes('fill="url(#' + gradient[1] + ')"'));
  assert.ok(markup.includes('mask="url(#' + mask[1] + ')"'));
  assert.match(markup, /stop-color="(?:red|#f00)"/);
  assert.match(markup, /stop-color="(?:blue|#00f)"/);
}

test('the CRA loader and CSS plugin resolve patched SVGO', () => {
  for (const [consumer, localRequire] of [['SVGR', requireFromSvgr], ['postcss-svgo', requireFromCssPlugin]]) {
    const { version } = localRequire('svgo/package.json');
    const match = /^2\.(\d+)\.(\d+)$/.exec(version);
    assert.ok(match, consumer + ' resolved SVGO ' + version + ' outside v2');
    const [, minor, patch] = match.map(Number);
    assert.ok(minor > 8 || (minor === 8 && patch >= 4), consumer + ' resolved SVGO ' + version + ' below 2.8.4');
  }
  assert.equal(requireFromReactScripts('@svgr/webpack/package.json').version, '6.5.1');
});

test('SVGO optimizes SVG geometry and rejects malformed XML', () => {
  const { data } = optimize(svg);
  assertSvgGeometry(data);
  assert.doesNotMatch(data, /Remove this comment/);
  const invalid = optimize('<svg><g></svg>');
  assert.equal(invalid.data, undefined);
  assert.match(invalid.error, /Unexpected close tag/);
});

test('postcss-svgo preserves geometry and internal references in CSS data URLs', async () => {
  const input = '.fixture { mask-image: url("data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + '") }';
  const result = await postcss([require('postcss-svgo')()]).process(input, { from: undefined });
  const encoded = /data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/.exec(result.css);
  assert.ok(encoded, 'Expected an SVG data URL');
  assertSvgGeometry(Buffer.from(encoded[1], 'base64').toString('utf8'));
});

test('the SVGR webpack loader preserves CRA component and asset exports', async () => {
  const loader = require(loaderPath).default || require(loaderPath);
  const options = { prettier: false, svgo: false, titleProp: true, ref: true, svgoConfig: {
    plugins: [{ removeViewBox: false }],
  } };
  const code = await new Promise((resolve, reject) => {
    loader.call({
      resourcePath: path.join(__dirname, 'fixture.svg'),
      getOptions: () => options,
      query: options,
      cacheable() {},
      fs: { readFile: (filename, callback) => callback(null, Buffer.from(svg)) },
      async: () => (error, output) => error ? reject(error) : resolve(output),
    }, 'export default "/static/media/fixture.svg";');
  });
  const compiled = transformSync(code, {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
  }).code;
  const exports = {};
  runInNewContext(compiled, { exports, require });
  assert.equal(exports.default, '/static/media/fixture.svg');
  const markup = renderToStaticMarkup(React.createElement(exports.ReactComponent, { title: 'Example icon' }));
  assertSvgGeometry(markup);
  assert.match(markup, /<title>Example icon<\/title>/);
});
