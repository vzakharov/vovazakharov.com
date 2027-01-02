import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  assertAudible,
  brightness,
  loudness,
  TEST_RATE,
} from '../../dsp/index.test-only';
import { gasp, glug, slop, squelch } from './wet';

const WET = { squelch, glug, slop, gasp };

/** The loudness of `samples` from one second of them to another. */
const loudOver = (samples: Float32Array, from: number, to: number): number =>
  loudness(samples.subarray(from * TEST_RATE, to * TEST_RATE));

describe('what somebody wet sounds like', () => {
  it('is finite and inside ±1, the same from the same seed', () => {
    for (const [name, sound] of Object.entries(WET)) {
      for (const seed of [0, 9, 0xff_ff_ff_ff]) {
        assertAudible(sound(seed, TEST_RATE));
      }
      assert.deepEqual(sound(4, TEST_RATE), sound(4, TEST_RATE), name);
      assert.notDeepEqual(sound(4, TEST_RATE), sound(5, TEST_RATE), name);
    }
  });

  it('treads at once in a shoe full of water, and sucks at it after', () => {
    const samples = squelch(3, TEST_RATE);
    assert.ok(loudOver(samples, 0, 0.1) > loudOver(samples, 0.34, 0.42));
    assert.ok(loudOver(samples, 0.24, 0.34) > 0.01);
  });

  it('gulps lower than it breathes', () => {
    assert.ok(
      brightness(gasp(3, TEST_RATE), 1000) >
        2 * brightness(glug(3, TEST_RATE), 1000),
    );
  });
});
