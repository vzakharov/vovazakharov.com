import type { Random } from '@/kernel/shared/lib/mulberry32';

import { drawnBelow } from './maze-arms';
import { type Dice, diceOf } from './maze-dice';

const farthest = (value: number): number => (value < 0 ? -1 : 1);

/**
 * The world's own dice, and two that push every bend as far as it goes: the
 * worst there can be, which no roll is likely to come to.
 */
export function diceBy(seed: string): Array<readonly [string, Dice]> {
  const world = { seed, maze: 0 };
  const fair = diceOf(world);
  const loaded = (by: (at: { x: bigint; y: bigint }) => number): Dice => ({
    ...fair,
    push: (node) => {
      const [east, south] = fair.push(node);
      return [farthest(east) * by(node), farthest(south)];
    },
  });
  return [
    ['fair', fair],
    ['all the way', loaded(() => 1)],
    ['now and then', loaded(({ x, y }) => ((x + y) % 3n === 0n ? 0 : 1))],
  ];
}

/** Somewhere on floor `n`, `margin` cells from its far edges at least. */
export function somewhere(random: Random, n: number, margin: bigint) {
  const cells = (1n << BigInt(n - 5)) - margin;
  return { x: drawnBelow(random, cells), y: drawnBelow(random, cells) };
}

/** Bent floors, from few bends to all of them. */
export const FLOORS = [8, 14, 27, 45, 66];
