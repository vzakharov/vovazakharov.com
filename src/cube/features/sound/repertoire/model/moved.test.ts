import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { powerIn } from '@/sound/shared/signal/index.test-only';

import { whole } from '../../dsp';
import { assertAudible, loudness } from '../../dsp/index.test-only';
import { waterMoved } from './moved';

const RATE = 32_000;
const SECONDS = 12;

const heard = (way: 'out' | 'in', seed = 3): Float32Array =>
  whole(waterMoved({ way, seconds: SECONDS }, seed, RATE)).samples;

/** How much more there is of high notes than of low ones from one second to another. */
function highness(samples: Float32Array, from: number, to: number): number {
  const part = samples.subarray(from * RATE, to * RATE);
  return powerIn(part, RATE, 700, 3000) / powerIn(part, RATE, 60, 300);
}

describe('a room’s worth of water on its way', () => {
  it('is heard as long as it says, and is the same from one seed', () => {
    for (const way of ['out', 'in'] as const) {
      const samples = heard(way);
      assertAudible(samples);
      assert.equal(samples.length, SECONDS * RATE);
      assert.deepEqual(heard(way), samples);
      assert.notDeepEqual(heard(way, 4), samples);
    }
  });

  it('is deeper the higher it stands, whichever way it goes', () => {
    const [out, back] = [heard('out'), heard('in')];
    assert.ok(highness(out, 1, 3) > 3 * highness(out, 9, 11));
    assert.ok(highness(back, 9, 11) > 3 * highness(back, 1, 3));
  });

  it('comes up out of silence and goes back into it', () => {
    for (const way of ['out', 'in'] as const) {
      const samples = heard(way);
      const middle = loudness(samples.subarray(5 * RATE, 7 * RATE));
      const ends = [
        samples.subarray(0, 0.05 * RATE),
        samples.subarray(-0.05 * RATE),
      ];
      for (const end of ends) assert.ok(loudness(end) < 0.2 * middle);
    }
  });
});
