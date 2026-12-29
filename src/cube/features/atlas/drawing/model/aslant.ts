import {
  type Cell,
  type Corner,
  CORNER_AT,
  CORNERS,
  type Room,
  roomAcross,
  type Slants,
  STEPS,
  turnedCorner,
  wallAcross,
  type WithCorner,
} from '@/cube/entities/world';

import { placeOf, sideKey } from '../../chart';

/** A corner a slanted wall runs across, and the keys of the two sides of its square that the wall joins. */
export type AcrossCorner = WithCorner & { joins: readonly [string, string] };

/** What slanted walls make of a room. */
export type Aslant = {
  /** The corners of its own square they cut off, and whether all is walled in there. */
  less: ReadonlyArray<AcrossCorner & { isSealed: boolean }>;
  /** The corners they add to it, each of the square with the key `of`, so many rooms `east` and `south`. */
  more: ReadonlyArray<
    AcrossCorner & { of: string } & Record<'east' | 'south', number>
  >;
};

/** What is made of a room no slanted wall touches. */
export const UNSLANTED: Aslant = { less: [], more: [] };

/** What the slanted walls of a floor make of each room of it. */
export type AslantAt = (room: Cell) => Aslant;

const cutAt = (square: Room, corner: Corner): AcrossCorner => {
  const keyOn = (side: Corner): string =>
    sideKey(wallAcross(square, STEPS[side]));
  return { corner, joins: [keyOn(corner), keyOn(turnedCorner(corner, 1))] };
};

/** What `slants` make of `room`. */
export const aslantBy = ({ cutsOf }: Slants, room: Room): Aslant => ({
  less: cutsOf(room).map(({ corner, beyond }) => ({
    ...cutAt(room, corner),
    isSealed: beyond === null,
  })),
  more: CORNERS.flatMap((corner) => {
    const square = roomAcross(room, corner);
    const there = turnedCorner(corner, 2);
    const isOwn = cutsOf(square).some(
      (cut) => cut.corner === there && cut.beyond !== null,
    );
    const { u, v } = CORNER_AT[corner];
    return isOwn
      ? [
          {
            ...cutAt(square, there),
            of: placeOf(square),
            east: 2 * u - 1,
            south: 2 * v - 1,
          },
        ]
      : [];
  }),
});
