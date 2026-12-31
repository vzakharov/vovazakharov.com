import assert from 'node:assert/strict';
import nodePath from 'node:path';
import { after, afterEach, before, it } from 'node:test';
import { createTestHarness, experimental_readRawConfig } from 'wrangler';

import { leaseSchema, RENTAL_MS } from '@/rental/shared/lease';

// test-reads: backends/rental/index.ts backends/rental/wrangler.jsonc

const root = nodePath.resolve(
  import.meta.dirname,
  '../../../../backends/rental',
);
const { rawConfig } = experimental_readRawConfig({
  config: nodePath.join(root, 'wrangler.jsonc'),
});
const vars = {
  RENTAL_LABEL: `gpu-run-88-${'a'.repeat(24)}`,
  LAUNCH_TOKEN: 'b'.repeat(64),
  VAST_CLEANUP_KEY: 'test-cleanup',
};
const server = createTestHarness({
  root,
  workers: [{ config: { ...rawConfig, vars } }],
});
before(async () => server.listen());
afterEach(async () => server.reset());
after(async () => server.close());

const ask = async (
  method = 'GET',
  token = vars.LAUNCH_TOKEN,
  path = '/lease',
) =>
  server.fetch(`https://rental.example${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
const deadline = async (method?: string) => {
  const answer = await ask(method);
  assert.equal(answer.status, 200);
  return leaseSchema.parse(await answer.json()).deadline;
};

it('answers only whoever holds the launch token, and only about the lease', async () => {
  assert.equal((await ask('POST', 'guess')).status, 403);
  assert.equal((await ask('POST', '')).status, 403);
  assert.equal((await ask('GET', vars.LAUNCH_TOKEN, '/')).status, 404);
  assert.equal(await deadline(), undefined);
});

it('arms once, for the length of a rental, and cannot be put off', async () => {
  const from = Date.now();
  const armed = await deadline('POST');
  assert.ok(armed !== undefined && armed >= from + RENTAL_MS);
  assert.ok(armed <= Date.now() + RENTAL_MS);
  assert.equal((await ask('POST')).status, 409);
  assert.equal((await ask('DELETE')).status, 409);
  assert.equal(await deadline(), armed);
});
