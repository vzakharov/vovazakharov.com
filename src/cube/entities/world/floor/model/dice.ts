import { z } from 'zod';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import {
  isWorldNumber,
  pathHash,
  roll,
  type Rolled,
  rollWith,
} from '@/dice/shared/roll';

/**
 * The deepest floor, where the game ends by design: a floor past it is refused
 * whole. It is also as far as `mix`'s two words number a floor's tiles.
 */
export const DEEPEST_FLOOR = 66;

/** How far down floor `n` is, 0 the first and 1 the deepest. */
export const depthOf = (n: number): number => (n - 1) / (DEEPEST_FLOOR - 1);

const placeKey = roll.key({ n: roll.int, x: roll.big, y: roll.big });
const levelKey = roll.key({
  n: roll.int,
  level: roll.int,
  x: roll.big,
  y: roll.big,
});

/** Rolled under the maze's own number, so a world's maze can be picked. */
const Bent = roll.struct({
  // Which way a bend pushes the rooms about a node of its grid.
  node: roll.over(levelKey, roll.word()),
  // A region's corridors and its own doorways.
  cell: roll.over(placeKey, roll.word()),
  // The same, for a floor that is one region, by the rectangle it takes up.
  region: roll.over(
    roll.key({
      n: roll.int,
      x: roll.big,
      y: roll.big,
      w: roll.big,
      h: roll.big,
    }),
    roll.word(),
  ),
  // Which arm of a block's cross has no gate, and where the others have it.
  block: roll.over(levelKey, roll.word()),
  // Which wall of a border an arm's gate takes, and an arm's one doorway.
  slot: roll.over(
    roll.key({
      n: roll.int,
      level: roll.int,
      x: roll.big,
      y: roll.big,
      arm: roll.int,
      i: roll.big,
    }),
    roll.word(),
  ),
  // One round function of the shuffle that numbers a floor's portal tiles.
  mix: roll.over(
    roll.key({ n: roll.int, round: roll.int, half: roll.big }),
    roll.word(),
  ),
  // The order a tile tries its walls in for its portal.
  tile: roll.over(placeKey, roll.word()),
  // What lines a town of the metro has, and where they cross its sides.
  metro: roll.over(
    roll.key({ x: roll.int, y: roll.int }),
    roll.struct({ lines: roll.word(), west: roll.word(), north: roll.word() }),
  ),
  // What a station of it looks like, by its crossroads.
  station: roll.over(roll.key({ i: roll.int, j: roll.int }), roll.word()),
  // Which of the stations that share an own word is called by the `nth` word of a list after it.
  after: roll.over(roll.key({ own: roll.int, nth: roll.int }), roll.word()),
  // What trains a line of it has, by its number, and how far into their way they are as the clock begins.
  train: roll.over(
    roll.key({ line: roll.int }),
    roll.struct({
      kind: roll.uniform(0, 1),
      look: roll.word(),
      there: roll.uniform(0, 1),
      back: roll.uniform(0, 1),
    }),
  ),
  // Which of an end's two tracks the `nth` train to come there has.
  siding: roll.over(
    roll.key({ line: roll.int, end: roll.int, nth: roll.int }),
    roll.word(),
  ),
});

/** Rolled under the world's number, whichever maze is picked for it. */
const Fixed = roll.struct({
  // Whether a dead end is a restroom: the lower, the likelier.
  restroomChance: roll.over(placeKey, roll.uniform(0, 1)),
  // Where the family of head `head` of floor `n` leads during period `epoch`:
  // its active floor, and the member arrived at there.
  portal: roll.struct({
    family: roll.over(
      roll.key({ n: roll.int, head: roll.big, epoch: roll.int }),
      roll.struct({ floor: roll.wide(), member: roll.wide() }),
    ),
  }),
});

export const sownSchema = z.object({
  seed: z.string().refine(isWorldNumber, 'Not a world number'),
  maze: z.number().int().nonnegative(),
});

/**
 * What a world's floors are laid from: the number everything in it is rolled
 * under, and which of its mazes is picked, any whole number naming one.
 */
export type Sown = z.infer<typeof sownSchema>;

const NUMBER_BITS = 64n;
/** What keeps neighbouring picks far apart: 2^64 over the golden ratio. */
const APART = 0x9e_37_79_b9_7f_4a_7c_15n;

/** The number `sown`'s maze is rolled under: another for every world and for every pick. */
export const mazeNumber = ({ seed, maze }: Sown): string =>
  String(
    (BigInt(seed) + BigInt(maze + 1) * APART) & ((1n << NUMBER_BITS) - 1n),
  );

/** How many bits a `roll.wide()` draw spans. */
const WIDE_BITS = 64n;

/** A draw of 64 bits scaled to an integer uniform on `[0, count)`. */
export const drawBelow = (wide: bigint, count: bigint): bigint =>
  (wide * count) >> WIDE_BITS;

/** A place of a grid of floor `n` whose squares are `2^level` across. */
export type Leveled = Parameters<Rolled<typeof Bent>['node']['at']>[0];

/** How a bend pushes the rooms about a node, east and south: from -1 to 1 of the most it may. */
export type Push = (node: Leveled) => readonly [east: number, south: number];

export type WithBent = { bent: Rolled<typeof Bent> };

export type Dice = WithBent & { push: Push };

export function diceOf(sown: Sown): Dice {
  const bent = rollWith(Bent, pathHash(mazeNumber(sown)));
  return {
    bent,
    push: (node) => {
      const random = mulberry32(bent.node.at(node));
      return [random() * 2 - 1, random() * 2 - 1];
    },
  };
}

export type FixedDice = Rolled<typeof Fixed>;

export const fixedDiceOf = ({ seed }: Sown): FixedDice =>
  rollWith(Fixed, pathHash(seed));
