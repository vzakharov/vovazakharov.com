import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  assertAudible,
  brightness,
  loudness,
  TEST_RATE,
} from '../../dsp/index.test-only';
import { clang, huff, slap, squeak, tut } from './impatience';

const SOUNDS = { clang, huff, slap, squeak, tut };

/** How loud each of `count` equal parts of `samples` is. */
const partsOf = (samples: Float32Array, count: number): number[] => {
  const long = Math.floor(samples.length / count);
  return Array.from({ length: count }, (_, nth) =>
    loudness(samples.subarray(nth * long, (nth + 1) * long)),
  );
};

describe('the sounds of impatience', () => {
  it('are finite and inside ±1, the same from the same seed', () => {
    for (const [name, sound] of Object.entries(SOUNDS)) {
      for (const seed of [0, 9, 0xff_ff_ff_ff]) {
        assertAudible(sound(seed, TEST_RATE));
      }
      assert.deepEqual(sound(4, TEST_RATE), sound(4, TEST_RATE), name);
      assert.notDeepEqual(sound(4, TEST_RATE), sound(5, TEST_RATE), name);
    }
  });

  it('squeaks brighter than it slaps', () => {
    for (const seed of [1, 2, 3]) {
      assert.ok(
        brightness(squeak(seed, TEST_RATE), 1500) >
          brightness(slap(seed, TEST_RATE), 1500),
      );
    }
  });

  it('is over with a slap at once, and rings on after a clang', () => {
    for (const seed of [1, 2, 3]) {
      const [slapped = 0, ...after] = partsOf(slap(seed, TEST_RATE), 4);
      assert.ok(slapped > 6 * (after.at(-1) ?? 0));
      const [blow = 0, , ringing = 0] = partsOf(clang(seed, TEST_RATE), 6);
      assert.ok(blow > ringing && ringing > blow / 12, `${blow} ${ringing}`);
    }
  });

  it('clicks its tongue with nothing between the clicks', () => {
    for (const seed of [1, 2, 3, 4]) {
      const parts = partsOf(tut(seed, TEST_RATE), 40);
      const loudest = Math.max(...parts);
      const clicked = parts.filter((loud) => loud > loudest / 3).length;
      assert.ok(clicked >= 2 && clicked <= 6, `${clicked}`);
      assert.ok(parts.filter((loud) => loud < loudest / 20).length > 20);
    }
  });
});
