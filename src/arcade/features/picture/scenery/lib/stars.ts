import type { Seeded, Timed } from '@/kernel/shared/typings';

import {
  type Box,
  type Canvas,
  cycled,
  dot,
  speckle,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';

type Field = Timed &
  Seeded & {
    stars: number;
    /** How far the nearest have gone by, in dots; those farther off go slower. */
    drift: Spot;
  };

/** Stars in three depths, some of them twinkling. */
export function sprinkle(
  canvas: Canvas,
  box: Box,
  { stars, drift, seconds, seed }: Field,
): void {
  for (let n = 0; n < stars; n += 1) {
    const depth = 1 + (n % 3);
    const x = cycled(
      speckle(n, 1, seed) * box.wide + drift.x / depth,
      box.wide,
    );
    const y = cycled(
      speckle(n, 2, seed) * box.tall + drift.y / depth,
      box.tall,
    );
    const isOut = (Math.floor(seconds * 3) + n) % 11 === 0;
    if (isOut) continue;
    const ink = [INK.text, INK.dim, INK.sky + 9][depth - 1] ?? INK.dim;
    dot(canvas, Math.floor(box.x + x), Math.floor(box.y + y), ink);
  }
}
