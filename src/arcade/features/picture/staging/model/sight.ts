import type { Turned } from '@/kernel/shared/typings';

import type { Distant, Wide } from '@/scene/shared/lib/plane';

import type { Spot } from '../../canvas';
import type { OnField } from '../../kit';
import type { Shown } from '../lib/actors';
import type { Written } from '../lib/sparks';

/** A place, and how wide what is there is. */
export type Patch = Spot & Wide;

/** A place of the board as it is seen on the canvas: how many dots across a cell is there, how far off it is, to tell what hides what, and how far the board is turned. */
export type Seen = Patch & Distant & Partial<Turned>;

/** A place in cells, and how many of them it is over the board. */
export type Lofty = Spot & { loft: number };

/** Where a place of the board, `over` cells over it, is on the canvas; null where it is out of sight. */
export type Sighting = (x: number, y: number, over: number) => Seen | null;

/** Where what is written over a place is seen: over it where one looks across the board, and farther up the board where one looks down on it. */
export const writtenBy =
  (sight: Sighting, holds: Gaze['holds']) =>
  ({ x, y, up }: Written): Seen | null =>
    holds === 'squat' ? sight(x, y, 1 + up) : sight(x, y - up, 1);

/** A board seen in a field, and how tall what is solid stands there, in cells; 0 where it is not seen to stand. */
export type Walled = OnField & { wallsTall: number };

/** One with figures on it. */
export type Figured = Walled & {
  /** How much larger than it is a figure is drawn. */
  swell: number;
  /** The kind not to be drawn, for being who looks. */
  leaves: number | null;
};

/** How many cells across what is `reach` of them is drawn: no larger than it is where that is much already, or it would hide the rest. */
export const swollen = (reach: number, swell: number): number =>
  Math.max(reach, Math.min(3, reach * swell));

/** A way of looking at a board: where its places are seen, whatever then draws them. */
export type Gaze = Figured & {
  sightOf: (shown: Shown) => Sighting;
  /** How a figure is held up to whoever looks: flat on the board, or standing on it, squat as things seen aslant are. */
  holds: 'flat' | 'squat' | 'upright';
  /** Whether each thing is seen in one place, however round the board goes. */
  isOnce: boolean;
  /** Whether the lines of the board are seen bent. */
  isBent: boolean;
  /** Where the horizon is, and how far round whoever looks has turned; null where none is seen. */
  horizonOf: ((shown: Shown) => { y: number; turn: number }) | null;
};
