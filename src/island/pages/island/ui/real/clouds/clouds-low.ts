import type { Sized } from '@/kernel/shared/typings';

import type { InBlock } from '@/gpu/shared/temporal';

import { frameFieldAt } from '@/island/shared/frame';

const RIGHT = frameFieldAt('right');
const UPWARD = frameFieldAt('upward');
const FORWARD = frameFieldAt('forward');

/**
 * `half`, a packed frame block of the `size` half frame, aimed so that the
 * low pass's pixel `(i, j)` looks through the half frame's pixel
 * `(share·i + x, share·j + y)`. Only `forward` moves: the ray through a pixel
 * is `forward + across·right − up·upward` and then made unit, so scaling the
 * whole of it by `share` and shifting it by the block's offset is a change of
 * `forward` alone, and `right`, `upward` and the viewport — the march's
 * `pixelSpan`, which sets its detail — stay the half frame's.
 */
export function lowBlock(
  half: Float32Array,
  [x, y]: InBlock,
  { width, height }: Sized,
  share: number,
): Float32Array<ArrayBuffer> {
  // Across the screen, -1 to 1: the low pixel's `a` stands for the half
  // pixel's `share·a + off`.
  const offX = share - 1 + (2 * x + 1 - share) / width;
  const offY = share - 1 + (2 * y + 1 - share) / height;
  const low = Float32Array.from(half);
  for (let k = 0; k < 3; k += 1) {
    const forward = half[FORWARD + k] ?? 0;
    const right = half[RIGHT + k] ?? 0;
    const upward = half[UPWARD + k] ?? 0;
    low[FORWARD + k] = (forward + offX * right - offY * upward) / share;
  }
  return low;
}
