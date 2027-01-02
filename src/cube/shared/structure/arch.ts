import { METRE, WALL_HALF } from '../lib/room-shape';

/** How wide the pier is that an arch stands on at either end of its wall, and the band of its blocks over the opening, in room sides. */
export const PIER_WIDE = 0.2 * METRE;

/**
 * The board over an arch's crown with the name of its station: its size, how
 * high its middle is, and how far out of the wall's line its face, in room
 * sides. It comes some 10 cm down into the opening, which leaves 2 m.
 */
export const ARCH_BOARD = {
  width: 2 * METRE,
  height: 0.3 * METRE,
  hungAt: 2.13 * METRE,
  proud: WALL_HALF + 0.13 * METRE,
};

/** A point on half of an arch, from where it springs at (0, 0) to its crown at (1, 1). */
export type OnArch = readonly [along: number, up: number];

/** The shape of an arch as wide as a wall. */
export type ArchShape = {
  /** How high over the floor it springs from its piers, and how high its crown is, in room sides. */
  spring: number;
  apex: number;
  /** One half of it; the other is its mirror. */
  half: readonly OnArch[];
};

/** The colours of what an arch is laid of, as `0xRRGGBB`. */
export type ArchBlocks = {
  /** Its blocks' by turns, from the floor up. */
  blocks: readonly [number, number];
  /** That of the one at its crown. */
  keystone: number;
};

/** An arch, as its station's look has it. */
export type Arch = ArchShape & ArchBlocks;
