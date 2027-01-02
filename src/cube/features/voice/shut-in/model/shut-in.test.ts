import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '@/sound/shared/signal';

import { heavingAt } from '../../undecided';
import { cryOf } from './shut-in';

const RATE = 32_000;
const SECONDS = 5;

function made(name: string | null, seed: number, seconds = SECONDS) {
  const { samples, render } = cryOf(name)(seed, seconds, RATE);
  render(Number.POSITIVE_INFINITY);
  return samples;
}

/** Seconds a cry is listened to at a time. */
const MOMENT = 0.05;

/** How loud the moments of `samples` are on the whole that `isOf` picks by their middle's second. */
function loudWhere(samples: Float32Array, isOf: (t: number) => boolean) {
  const powers = Array.from({ length: SECONDS / MOMENT }, (_, nth) => nth)
    .filter((nth) => isOf((nth + 0.5) * MOMENT))
    .map((nth) => {
      const from = Math.round(nth * MOMENT * RATE);
      const moment = samples.subarray(from, from + MOMENT * RATE);
      return moment.reduce((sum, sample) => sum + sample ** 2, 0);
    });
  return powers.reduce((sum, power) => sum + power, 0) / powers.length;
}

const OWN = [
  'cat-in-a-mug',
  'fish-in-shoes',
  'jarren',
  'nobody-in-it',
  'sidelong',
];

for (const name of OWN) {
  describe(`the cry of ${name}`, () => {
    const cries = [1, 2, 3].map((seed) => made(name, seed));

    it('is one for everyone, another each time, and nobody else’s', () => {
      assert.deepEqual(made(name, 2), cries[1]);
      assert.notDeepEqual(cries[0], cries[1]);
      assert.notDeepEqual(made(null, 2), cries[1]);
    });

    it('is heard, never clips, and lasts what it is given', () => {
      for (const samples of cries) {
        const peak = peakOf(samples);
        assert.ok(peak > 0.2 && peak < 1, `peaks at ${String(peak)}`);
        assert.ok(samples.every((sample) => Number.isFinite(sample)));
        assert.equal(samples.length, SECONDS * RATE);
      }
      assert.equal(made(name, 1, 0.4).length, 0.4 * RATE);
    });

    it('is loudest where the paper is seen to bulge', () => {
      for (const [nth, samples] of cries.entries()) {
        const bulge = (t: number): number =>
          heavingAt(nth + 1, SECONDS, t)?.strained ?? 0;
        const pushing = loudWhere(samples, (t) => bulge(t) > 0.4);
        const resting = loudWhere(samples, (t) => bulge(t) < 0.05);
        assert.ok(pushing > 2 * resting, String(pushing / resting));
      }
    });
  });
}
