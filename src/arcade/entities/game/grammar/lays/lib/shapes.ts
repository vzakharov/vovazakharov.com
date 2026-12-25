import type { Rolls } from '@/arcade/shared/rolls';

import { everyShape, type Shape } from '../../../design';

/**
 * How many cells a game's pieces have, one number or several: all that there
 * are of four are the best known.
 */
const SIZES: ReadonlyArray<readonly [readonly number[], number]> = [
  [[4], 4],
  [[5], 1.5],
  [[3], 1],
  [[1, 2, 3], 1],
  [[2, 3, 4], 1.5],
];

/** The most shapes anybody would tell apart. */
const MOST = 7;

/** The shapes a game drops, and how many cells the largest has. */
export function shapesOf(rolls: Rolls): {
  shapes: readonly Shape[];
  cells: number;
} {
  const sizes = rolls.weighed('cells', SIZES);
  const all = sizes.flatMap((cells) => everyShape(cells));
  const shapes = rolls.shuffled('shapes', all).slice(0, MOST);
  return { shapes, cells: Math.max(...sizes) };
}
