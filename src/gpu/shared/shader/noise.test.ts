import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fbm } from './noise';

describe('the noise twin', () => {
  it('gives what an independent implementation of the WGSL gives', () => {
    for (const [point, salt, octaves, expected] of [
      [[0, 0], 338, 3, 0.304_567_686_1],
      [[3.25, 7.5], 338, 3, 0.531_387_579_2],
      [[111.3, 40.9], 338, 3, 0.749_993_150_5],
      [[-2.5, 0.75], 7, 1, 0.463_926_315_3],
      [[12.1, 5.6], 312, 4, 0.454_351_148_3],
    ] as const) {
      assert.ok(
        Math.abs(fbm(point, salt, octaves) - expected) < 1e-9,
        String(point),
      );
    }
  });
});
