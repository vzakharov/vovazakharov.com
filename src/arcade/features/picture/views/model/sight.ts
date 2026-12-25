import type { Spot } from '../../canvas';

/** A place of the board as it is seen on the canvas. */
export type Seen = Spot & {
  /** How many dots across a cell is there. */
  size: number;
  /** How far off it is, to tell what hides what: the more the farther. */
  far: number;
  /** How far round, in radians, the board is turned there. */
  turn?: number;
};

/** Where a place of the board, `high` cells over it, is on the canvas; null where it is out of sight. */
export type Sight = (x: number, y: number, high: number) => Seen | null;
