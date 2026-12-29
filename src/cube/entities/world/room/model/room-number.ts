import { roomsAcross } from '@/cube/shared/lib/room-shape';

import type { Room } from './room';

/**
 * `room`'s number on its floor, from 1, along the Hilbert curve through it: two
 * numbers in a row are always two rooms side by side, and the four rooms under
 * room `k` are the floor below's `4k - 3` to `4k`.
 */
export function roomNumber({ n, ...room }: Room): bigint {
  const across = roomsAcross(n);
  let { x, y } = room;
  let before = 0n;
  for (let half = across / 2n; half > 0n; half /= 2n) {
    const isEast = (x & half) !== 0n;
    const isSouth = (y & half) !== 0n;
    before = before * 4n + (isEast ? (isSouth ? 2n : 3n) : isSouth ? 1n : 0n);
    // The first quarter and the last lie on their side, the last turned about.
    if (isSouth) continue;
    if (isEast) [x, y] = [across - 1n - x, across - 1n - y];
    [x, y] = [y, x];
  }
  return before + 1n;
}
