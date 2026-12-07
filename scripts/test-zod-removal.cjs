const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const { createFormControl } = require('react-hook-form');

test('the frontend and its installed form libraries do not resolve Zod', () => {
  const consumers = [
    require,
    createRequire(require.resolve('react-hook-form')),
    createRequire(require.resolve('@hookform/resolvers')),
  ];
  for (const consumer of consumers) {
    assert.throws(() => consumer.resolve('zod'), { code: 'MODULE_NOT_FOUND' });
  }
});

test('React Hook Form validates nested fields with its built-in rules', async () => {
  const form = createFormControl({
    defaultValues: { profile: { name: '', nickname: null, enabled: true } },
  });
  form.register('profile.name', {
    required: 'Name is required',
    validate: (value) => typeof value === 'string' || 'Name must be text',
  });

  let outcome;
  const collect = form.handleSubmit(
    (values) => { outcome = { values }; },
    (errors) => { outcome = { type: errors.profile.name.type, message: errors.profile.name.message }; },
  );

  await collect();
  assert.deepEqual(outcome, { type: 'required', message: 'Name is required' });
  form.setValue('profile.name', 42);
  await collect();
  assert.deepEqual(outcome, { type: 'validate', message: 'Name must be text' });
  form.setValue('profile.name', 'Example');
  await collect();
  assert.deepEqual(outcome, {
    values: { profile: { name: 'Example', nickname: null, enabled: true } },
  });
});
