import type { Box, Spot } from '../../canvas';
import type { Shown } from '../lib/actors';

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

/** A way of looking at a board: where its places are seen, whatever then draws them. */
export type Gaze = {
  /** The part of the canvas the board is seen in. */
  field: Box;
  sightOf: (shown: Shown) => Sight;
  /** How tall what is solid stands, in cells; 0 where it is not seen to stand. */
  walls: number;
  /** How a figure is held up to whoever looks: flat on the board, or standing on it, squat as things seen aslant are. */
  holds: 'flat' | 'squat' | 'upright';
  /** How much larger than it is a figure is drawn. */
  swell: number;
  /** Whether each thing is seen in one place, however round the board goes. */
  isOnce: boolean;
  /** Whether the lines of the board are seen bent. */
  isBent: boolean;
  /** The kind not to be drawn, for being who looks. */
  leaves: number | null;
  /** Where the horizon is, and how far round whoever looks has turned; null where none is seen. */
  horizonOf: ((shown: Shown) => { y: number; turn: number }) | null;
};
