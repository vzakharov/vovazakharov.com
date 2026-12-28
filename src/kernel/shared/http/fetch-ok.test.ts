import assert from 'node:assert/strict';
import { it } from 'node:test';
import { z } from 'zod';

import { errorClass } from '../lib/error-class';
import { fetchParsed } from './fetch-ok';

const PriceError = errorClass('PriceError');
const url = 'https://shop.example/price';

const price = async () =>
  fetchParsed(url, z.object({ price: z.number() }), PriceError);

const failure = (outcome: string) => ({
  name: 'PriceError',
  message: `${url} ${outcome}`,
});

it('parses the answer, and fails by name on any other', async (t) => {
  const answers = [
    Response.json({ price: 3, extra: true }),
    Response.json({ price: '3' }),
    new Response('<html>'),
    Response.json({ price: 3 }, { status: 503 }),
  ];
  t.mock.method(globalThis, 'fetch', () => {
    const answer = answers.shift();
    if (!answer) throw new TypeError('offline');
    return answer;
  });
  assert.deepEqual(await price(), { price: 3 });
  await assert.rejects(price(), failure('answered something unexpected'));
  await assert.rejects(price(), failure('answered something unexpected'));
  await assert.rejects(price(), failure('answered 503'));
  await assert.rejects(price(), failure('did not answer'));
});
