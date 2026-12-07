const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const editorConsumers = [
  'react-dev-utils/launchEditor',
  'launch-editor/guess',
];

const editorArguments = [
  'Example Editor',
  '--label',
  'two words',
  'quote: "yes"',
  "apostrophe: 'yes'",
  'literal & | ; $ # % ^ []',
  'C:\\Workspace Folder\\file.js',
  '/workspace folder/file.js',
];

for (const consumer of editorConsumers) {
  const requireFromEditor = createRequire(require.resolve(consumer));
  const { parse, quote } = requireFromEditor('shell-quote');

  test(consumer + ' resolves a patched shell-quote version', () => {
    const { version } = requireFromEditor('shell-quote/package.json');
    const [major, minor] = version.split('.').map(Number);
    assert.ok(major > 1 || (major === 1 && minor >= 11),
      consumer + ' resolved shell-quote ' + version + ' (minimum 1.11.0)');
  });

  test(consumer + ' preserves quoted editor arguments as data', () => {
    assert.deepEqual(parse(quote(editorArguments)), editorArguments);
    assert.deepEqual(parse(quote(['first line\nsecond line'])), ['first line\nsecond line']);
  });
}

test('launch-editor parses a configured editor without starting a process', () => {
  const guessEditor = require('launch-editor/guess');
  const command = '"Example Editor" --label "two words" "quote: \\"yes\\"" "literal & | ; $ #"';
  assert.deepEqual(guessEditor(command), [
    'Example Editor', '--label', 'two words', 'quote: "yes"', 'literal & | ; $ #',
  ]);
});
