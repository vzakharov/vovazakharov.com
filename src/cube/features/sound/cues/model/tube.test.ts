import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loudness, TEST_RATE } from '../../dsp/index.test-only';
import { tubeOn } from './tube';

const between = (samples: Float32Array, from: number, to: number) =>
  samples.subarray(from * TEST_RATE, to * TEST_RATE);

/** How many times a second `samples` cross from below nothing to above it, its highs blurred away first. */
function pitch(samples: Float32Array): number {
  let held = 0;
  let was = 0;
  let crossings = 0;
  for (const sample of samples) {
    held += (sample - held) * 0.02;
    if (was < 0 && held >= 0) crossings += 1;
    was = held;
  }
  return (crossings * TEST_RATE) / samples.length;
}

describe('tubeOn', () => {
  const tube = tubeOn(3, TEST_RATE);

  it('swings up in pitch as the picture opens', () => {
    assert.ok(
      pitch(between(tube, 0.32, 0.42)) > 1.5 * pitch(between(tube, 0.06, 0.18)),
    );
  });

  it('is mostly over within a second, and ends in nothing', () => {
    const opening = loudness(between(tube, 0.25, 0.4));
    assert.ok(loudness(between(tube, 1, 1.1)) < 0.25 * opening);
    assert.ok(Math.abs(tube.at(-1) ?? 1) < 1e-3);
  });

  it('is its own for every machine, and the same each time', () => {
    assert.deepEqual(tubeOn(3, TEST_RATE), tube);
    assert.notDeepEqual(tubeOn(4, TEST_RATE), tube);
  });
});
