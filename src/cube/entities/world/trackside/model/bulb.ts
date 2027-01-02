import type { WithAlong } from '@/scene/shared/lib/plane';

import type { Vec3 } from '@/gpu/shared/view';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE } from '@/cube/shared/lib/room-shape';

import {
  type BySide,
  type Footing,
  isSunk,
  offSide,
  patchBy,
} from '../../footing';
import { STEPS_DOWN } from '../../metro';
import type { InRoomOf, Quad, Room } from '../../room';
import { type WallsIn, wallsIn } from '../../setting';
import {
  type Corner,
  CORNERS,
  doorSides,
  halfAt,
  type Laid,
  turnedCorner,
} from '../../wall';
import { blockOver, type Made } from './solid';

/** One in how many rooms along a tunnel has a bulb of its own on its wall. */
const EVERY = 5n;

const BULB = {
  high: 2.19 * METRE,
  out: 0.12 * METRE,
  long: 0.24 * METRE,
  thick: 0.09 * METRE,
  lit: 0xff_a8_52,
  dead: 0x1c_19_16,
} as const;

const CAGE = {
  long: 0.34 * METRE,
  deep: 0.2 * METRE,
  paint: 0x2b_27_22,
} as const;

/** A bulb on a tunnel's wall: where it hangs in its room, and by which side of it. */
type Bulb = InRoomOf & BySide & WithAlong;

/** Where along the wall on `side` of a room the middle is of what a slanted wall leaves of it, null where that is nothing. */
function middleOn(
  [lefts, rights]: WallsIn['halves'],
  side: Corner,
): number | null {
  const ends = [
    ...(lefts[side] ? [turnedCorner(side, 3)] : []),
    ...(rights[side] ? [side] : []),
  ];
  const [one, other = one] = ends.map((corner) => halfAt(side, corner));
  if (one === undefined || other === undefined) return null;
  return (1 + one + other) / 4;
}

/** The bulbs on the walls of `room`, standing as `footing` has it: one over each door, and one every so often with no door by. */
export function bulbsIn(walls: Laid, footing: Footing, room: Room): Bulb[] {
  if (!isSunk(footing)) return [];
  const hasDoor = doorSides(walls, room);
  const over = CORNERS.filter((side) => hasDoor[side]);
  if (over.length > 0)
    return over.map((side) => ({ room, side, along: DOORWAY_CUT.middle }));
  // Two rows apart, so that those on the far wall come between those on the near.
  if ((room.x + 2n * room.y) % EVERY !== 0n) return [];
  const { halves } = wallsIn(walls, room);
  return CORNERS.flatMap((side) => {
    const along = middleOn(halves, side);
    return along === null ? [] : [{ room, side, along }];
  }).slice(0, 1);
}

/** Where in its room a bulb is. */
export const bulbAt = ({ side, along }: Bulb): Vec3 => {
  const { u, v } = offSide(side, along, BULB.out);
  return [u, BULB.high, v];
};

/**
 * Where the light beyond the steps of a room standing as `footing` has it
 * comes in: over each flight that goes straight up to its door.
 */
export const mouthsIn = (footing: Footing): Vec3[] =>
  footing.flights
    .filter(({ landing }) => landing === 0)
    .map(({ side, at }) => {
      const { u, v } = offSide(side, at + STEPS_DOWN.wide / 2, 0);
      return [u, 1.9 * METRE, v];
    });

/** A bulb and its cage, in its room's frame. */
export function bulbQuads(bulb: Bulb, isLit: boolean): Quad[] {
  const { room, side, along } = bulb;
  const { high, long, thick, out, lit, dead } = BULB;
  const made = (
    surface: Made['surface'],
    paint: number,
    [wide, near, far]: readonly [number, number, number],
    reach: readonly [number, number],
  ): Quad[] =>
    blockOver(
      patchBy(side, [along - wide / 2, along + wide / 2], [near, far]),
      reach,
      { room, surface, paint },
    );
  return [
    ...made(
      'glass',
      isLit ? lit : dead,
      [long, out - thick / 2, out + thick / 2],
      [high - thick / 2, high + thick / 2],
    ),
    ...made(
      'metal',
      CAGE.paint,
      [CAGE.long, 0, CAGE.deep],
      [high + 0.06 * METRE, high + 0.085 * METRE],
    ),
  ];
}
