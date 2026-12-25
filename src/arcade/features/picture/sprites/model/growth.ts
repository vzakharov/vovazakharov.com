import type { Rolls } from '@/arcade/shared/rolls';

import { SLOT } from '../../colour';
import { bead, box, limb, oval, type Part, type Point } from './parts';

/** How a machine's artist does eyes. */
export const EYES = ['dots', 'big', 'tall', 'visor', 'angry'] as const;
type EyeStyle = (typeof EYES)[number];

/** What a thing is doing in a picture of it. */
export type Pose = {
  /** Which of its four pictures; any whole number goes round them. */
  strides: number;
  faces: number;
};

/** Whether a thing is what another was turned into: a lamp that is lit. */
export type Changed = { isChanged: boolean };
export type Eyed = { eyes: EyeStyle };

/** What a plan is drawn from: the thing's own dice, and what it is doing. */
export type Growth = Rolls &
  Pose &
  Changed &
  Eyed & {
    /** Its picture as a swing: 0, 1, 0, -1. */
    swaying: number;
    /** Where it looks, -1 to 1 each way. */
    look: Point;
  };

/** Which way a thing drawn by a plan goes: turned all round, turned about, or always facing whoever looks. */
export type Facing = 'round' | 'side' | 'front';

export type Plan = { facing: Facing; grow: (growth: Growth) => Part[] };

/** Two eyes, each `gap` from `(x, y)`, as large as `size`. */
export function eyesAt(
  { eyes, look }: Growth,
  x: number,
  y: number,
  gap: number,
  size = 0.2,
): Part[] {
  const [lx, ly] = [look[0] * size * 0.45, look[1] * size * 0.45];
  const pair = (part: (at: number, side: number) => Part): Part[] => [
    part(x - gap, -1),
    part(x + gap, 1),
  ];
  const { dark, white } = SLOT;
  switch (eyes) {
    case 'dots': {
      return pair((at) => bead(at, y, 1, 1.4));
    }
    case 'big': {
      return [
        ...pair((at) => oval(at, y, size, size, white)),
        ...pair((at) => bead(at + lx, y + ly, 1.2, 1.2)),
      ];
    }
    case 'tall': {
      return [
        ...pair((at) => oval(at, y, size * 0.75, size * 1.25, white)),
        ...pair((at) => bead(at + lx, y + ly, 1, 1.6)),
      ];
    }
    case 'visor': {
      return [
        box(x, y, gap + size, size * 0.75, dark),
        ...pair((at) => bead(at + lx, y, 1, 1, white)),
      ];
    }
    case 'angry': {
      return [
        ...pair((at) => oval(at, y, size, size * 0.85, white)),
        ...pair((at) => bead(at + lx, y + 0.05, 1, 1)),
        ...pair((at, side) =>
          limb(
            [at - side * size, y - size * 0.35],
            [at + side * size, y - size * 1.25],
            0.05,
            dark,
          ),
        ),
      ];
    }
    default: {
      throw new TypeError(`Not eyes: ${String(eyes satisfies never)}`);
    }
  }
}
