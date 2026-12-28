/** One answer for each of a room's sides, in the world's step order. */
export type Sides = readonly [
  east: boolean,
  south: boolean,
  west: boolean,
  north: boolean,
];

/** `sides` as the low four bits of a word, the first in the lowest. */
export const bitsOf = (sides: Sides): number =>
  sides.reduce((bits, holds, side) => bits | (holds ? 1 << side : 0), 0);

/**
 * What a room is built as: which of its sides are closed walls, and whether it
 * is a restroom, fitted, tiled and lit as one whatever its floor is.
 */
export type RoomBuild = { closed: Sides; isRestroom: boolean };
