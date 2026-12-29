import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '@/sound/shared/signal';
import { powerIn } from '@/sound/shared/signal/index.test-only';

import { undecided } from './undecided';

const RATE = 32_000;
const SECONDS = 2;

function made(seed: number, seconds = SECONDS): Float32Array {
  const { samples, render } = undecided(seed, seconds, RATE);
  render(Number.POSITIVE_INFINITY);
  return samples;
}

/** The bands a cry is told apart by, in hertz, from a groan up to a squeal. */
const BANDS = [
  [40, 250],
  [250, 700],
  [700, 1800],
  [1800, 5000],
] as const;

/** The number of the band `samples` have the most power in. */
function colourOf(samples: Float32Array): number {
  const powers = BANDS.map(([low, high]) => powerIn(samples, RATE, low, high));
  return powers.indexOf(Math.max(...powers));
}

const CRIES = Array.from({ length: 24 }, (_, seed) => made(seed));

describe('undecided', () => {
  it('is one cry for everyone, and never another’s', () => {
    assert.deepEqual(made(3), CRIES[3]);
    const heard = CRIES.map((samples) =>
      samples.slice(20_000, 20_050).join(','),
    );
    assert.equal(new Set(heard).size, heard.length);
  });

  it('is loud, never clips, and lasts what it is given', () => {
    for (const samples of CRIES) {
      const peak = peakOf(samples);
      assert.ok(peak > 0.3 && peak < 1, `peaks at ${String(peak)}`);
      assert.ok(samples.every((sample) => Number.isFinite(sample)));
      assert.equal(samples.length, SECONDS * RATE);
    }
    assert.equal(made(1, 0.4).length, 0.4 * RATE);
  });

  it('settles on no colour, neither within a cry nor from one to the next', () => {
    const quarter = RATE / 4;
    const colours = CRIES.map((samples) =>
      Array.from({ length: SECONDS * 4 }, (_, nth) =>
        colourOf(samples.subarray(nth * quarter, (nth + 1) * quarter)),
      ),
    );
    const restless = colours.filter((each) => new Set(each).size > 1);
    assert.ok(restless.length > 18, String(restless.length));
    assert.equal(new Set(colours.flat()).size, BANDS.length);
  });

  it('is made in pieces as it is made at once', () => {
    const { samples, render } = undecided(3, SECONDS, RATE);
    assert.equal(render(0), false);
    while (!render(999));
    assert.deepEqual(samples, CRIES[3]);
  });
});
