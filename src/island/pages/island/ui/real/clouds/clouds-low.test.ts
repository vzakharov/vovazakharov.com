import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FRAME_BLOCK_BYTES, frameFieldAt } from '@/island/shared/frame';

import { lowBlock } from './clouds-low';

type Triple = readonly [number, number, number];

const field = (
  block: Float32Array,
  name: 'forward' | 'right' | 'upward',
): Triple => {
  const at = frameFieldAt(name);
  return [block[at] ?? 0, block[at + 1] ?? 0, block[at + 2] ?? 0];
};

/** `ray.wgsl`'s `rayThrough`, made unit, for a block whose viewport is `size`. */
const rayThrough = (
  block: Float32Array,
  [px, py]: readonly [number, number],
  [width, height]: readonly [number, number],
): number[] => {
  const ax = (px / width) * 2 - 1;
  const ay = (py / height) * 2 - 1;
  const forward = field(block, 'forward');
  const right = field(block, 'right');
  const upward = field(block, 'upward');
  const ray = forward.map(
    (f, k) => f + ax * (right[k] ?? 0) - ay * (upward[k] ?? 0),
  );
  const length = Math.hypot(...ray);
  return ray.map((v) => v / length);
};

describe('lowBlock', () => {
  const size = [320, 200] as const;
  const half = new Float32Array(FRAME_BLOCK_BYTES / 4);
  half.set([0.1, 0.2, 0.97], frameFieldAt('forward'));
  half.set([0.6, -0.05, 0.01], frameFieldAt('right'));
  half.set([0.02, 0.4, -0.08], frameFieldAt('upward'));

  for (const share of [1, 2, 4]) {
    for (const [x, y] of [
      [0, 0],
      [share - 1, 0],
      [share - 1, share - 1],
    ] as const) {
      it(`aims the low pixel at its block's (${String(x)}, ${String(y)}) at share ${String(share)}`, () => {
        const low = lowBlock(
          half,
          [x, y],
          { width: size[0], height: size[1] },
          share,
        );
        for (const [i, j] of [
          [0, 0],
          [17, 9],
          [79, 49],
        ] as const) {
          const seen = rayThrough(low, [i + 0.5, j + 0.5], size);
          const meant = rayThrough(
            half,
            [share * i + x + 0.5, share * j + y + 0.5],
            size,
          );
          for (const [k, v] of seen.entries()) {
            assert.ok(Math.abs(v - (meant[k] ?? 0)) < 1e-6);
          }
        }
      });
    }
  }

  it('leaves the screen axes, and so the march detail, as they were', () => {
    const low = lowBlock(half, [1, 1], { width: 320, height: 200 }, 4);
    assert.deepEqual(field(low, 'right'), field(half, 'right'));
    assert.deepEqual(field(low, 'upward'), field(half, 'upward'));
  });
});
