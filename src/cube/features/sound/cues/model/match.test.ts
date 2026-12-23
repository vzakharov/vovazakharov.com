import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { brightness, loudness, TEST_RATE } from '../../dsp/index.test-only';
import { footstep } from './footstep';
import { kill } from './kill';
import { matchbox, strike } from './match';
import { plasticStep, stride } from './stride';

const SEEDS = [1, 2, 3, 4, 5, 6];
const across = (measure: (seed: number) => number): number => {
  let sum = 0;
  for (const seed of SEEDS) sum += measure(seed);
  return sum / SEEDS.length;
};

const bright = (full: number) =>
  across((seed) => brightness(matchbox(full, seed, TEST_RATE), 2000));

describe('matchbox', () => {
  it('rattles duller the fuller it is', () => {
    assert.ok(bright(1) < bright(0.3));
    assert.ok(bright(0.3) < bright(0.02));
  });
});

describe('strike', () => {
  it('is over at once when it fails, and burns on when it catches', () => {
    const failed = strike(false, 2, TEST_RATE);
    const caught = strike(true, 2, TEST_RATE);
    assert.ok(caught.length > 3 * failed.length);
    const late = (samples: Float32Array) =>
      loudness(samples.subarray(0.3 * TEST_RATE, 0.4 * TEST_RATE));
    assert.ok(late(caught) > 4 * late(failed));
  });
});

describe('kill', () => {
  it('stops dead: loud to within a hundredth of a second of its end', () => {
    const last = kill(2, TEST_RATE).subarray(
      -0.02 * TEST_RATE,
      -0.01 * TEST_RATE,
    );
    assert.ok(loudness(last) > 0.01, String(loudness(last)));
  });
});

describe('stride', () => {
  it('is a plain step at a walk and pushes off at a run', () => {
    assert.deepEqual(
      stride('tile', 0.4, 3, TEST_RATE),
      footstep('tile', 0.4, 3, TEST_RATE),
    );
    assert.ok(
      stride('tile', 1, 3, TEST_RATE).length >
        footstep('tile', 1, 3, TEST_RATE).length,
    );
  });

  it('sounds hollower under a mannequin, on whatever floor', () => {
    for (const footing of ['tile', 'carpet', 'wet'] as const) {
      assert.notDeepEqual(
        plasticStep(footing, 1, 3, TEST_RATE),
        footstep(footing, 1, 3, TEST_RATE),
      );
    }
  });
});
