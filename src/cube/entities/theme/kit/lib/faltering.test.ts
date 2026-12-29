import assert from 'node:assert/strict';
import test from 'node:test';

import { hashOf, unitOf } from '@/gpu/shared/shader';
import { scalarWgsl } from '@/gpu/shared/shader/index.test-only';

import { FLASHES } from '@/cube/shared/lib/flashes';

import { FALTERING } from './faltering.shader.generated';

const shader = scalarWgsl(`${FLASHES.listing}\n${FALTERING.listing}`, {
  hashOf,
  unitOf,
});

const HOUR = 517_000;
/** Two minutes about the turn of an hour, a hundred instants a second. */
const TICKS = Array.from({ length: 12_000 }, (_, nth) => nth - 6000);

/** The ticks at which the light of `word` begins to fail, `often` the share of the times it could. */
function flashesOf(word: number, often: number): number[] {
  let was = 0;
  return TICKS.filter((tick) => {
    const [hour, seconds] =
      tick < 0 ? [HOUR - 1, 3600 + tick / 100] : [HOUR, tick / 100];
    const now = shader('faltering', seconds, hour, word, often);
    const begins = now > was;
    was = now;
    return begins;
  });
}

await test('no second has more than three flashes of a light in it, however often it fails', () => {
  for (const word of [1, 2, 3]) {
    const flashes = flashesOf(word, 1);
    assert.ok(flashes.length > 200, String(flashes.length));
    for (const [nth, at] of flashes.entries())
      assert.ok((flashes[nth + 3] ?? Infinity) - at >= 100, String(at));
  }
});

await test('two lights keep no time with each other', () => {
  const [one = [], other = []] = [4, 5].map((word) => flashesOf(word, 0.8));
  const together = one.filter((at) => other.includes(at));
  assert.ok(together.length < one.length / 10, String(together.length));
});
