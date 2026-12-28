import assert from 'node:assert/strict';
import { it } from 'node:test';

import { tornAt } from './footage';

it('tears now and then, a few rows at a time, alike for all at one moment', () => {
  const moments = Array.from({ length: 6000 }, (_, at) => 1.7e12 + at * 160);
  const torn = moments.flatMap((epochMs) => tornAt(epochMs) ?? []);
  assert.ok(torn.length > 120 && torn.length < 300, String(torn.length));
  for (const { tall, aside } of torn) {
    assert.ok(tall <= 0.12);
    assert.ok(Math.abs(aside) <= 0.04);
  }
  const [first] = moments;
  assert.ok(first !== undefined);
  assert.deepEqual(tornAt(first), tornAt(first + 159));
});
