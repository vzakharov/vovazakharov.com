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

/** A room that knows which of its sides are closed walls. */
export type Walled = { closed: Sides };

/** What a room is built as: a restroom is fitted, tiled and lit as one whatever its floor is. */
export type RoomBuild = Walled & { isRestroom: boolean };
