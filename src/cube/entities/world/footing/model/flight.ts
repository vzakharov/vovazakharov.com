import type { Placed } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE } from '@/cube/shared/lib/room-shape';

import type { InRoom } from '../../room';
import { type Corner, CORNERS } from '../../wall';
import type { Convex, Segment } from './convex';

/** How high the bed a track is laid on is, from its floor's own level. */
export const BED = -METRE;

/** What steps are made by, in room sides. */
export const STEPS_DOWN = {
  /** How many treads there are between the top and the bed. */
  treads: 4,
  tread: 0.26 * METRE,
  wide: 0.815 * METRE,
  /** How deep the landing behind a door is. */
  landing: 0.6 * METRE,
  /** How far from a corner of the room steps up to a platform keep. */
  clear: 0.21 * METRE,
} as const;

/** How far along its wall steps behind a door start, their middle being the doorway's. */
const BEHIND_DOOR = DOORWAY_CUT.middle - STEPS_DOWN.wide / 2;

/** How far steps go out into a room, from their landing on. */
export const STEPS_RUN = STEPS_DOWN.treads * STEPS_DOWN.tread;

/** What comes from one side of its room, by the order of `STEPS`. */
export type BySide = { side: Corner };

/**
 * Steps down to the bed from one side of a room, railed on both sides: what
 * they come from is a door, by way of a landing, or the end of a platform. They
 * are `at` so far along that side, from its north or west end.
 */
export type Flight = BySide &
  Placed<number> & {
    /** How far out of it their landing goes, 0 for none. */
    landing: number;
    /** Whether the landing is another flight's too, and open to it. */
    isShared: boolean;
  };

/** The place so far `along` a side of a room from its north or west end, and so far `out` from it. */
export const offSide = (side: Corner, along: number, out: number): InRoom =>
  (
    [
      { u: 1 - out, v: along },
      { u: along, v: 1 - out },
      { u: out, v: along },
      { u: along, v: out },
    ] as const
  )[side];

/** How far along a side of a room `at` is, and how far out from it. */
export const fromSide = (
  side: Corner,
  { u, v }: InRoom,
): readonly [along: number, out: number] =>
  (
    [
      [v, 1 - u],
      [u, 1 - v],
      [v, u],
      [u, v],
    ] as const
  )[side];

/** What of a room so far along a side, and so far out from it, is between two places. */
export function patchBy(
  side: Corner,
  [from, to]: readonly [number, number],
  [near, far]: readonly [number, number],
): Convex {
  const corners = [
    offSide(side, from, near),
    offSide(side, to, near),
    offSide(side, to, far),
    offSide(side, from, far),
  ];
  // Along a side and out from it is clockwise on the north and the east alone.
  return side === 3 || side === 0 ? corners : corners.toReversed();
}

/** Where a flight is, along its side and out from it. */
export const flightReach = ({
  at,
  landing,
}: Flight): {
  along: readonly [number, number];
  out: readonly [number, number];
} => ({
  along: [at, at + STEPS_DOWN.wide],
  out: [0, landing + STEPS_RUN],
});

/**
 * How far along its side a flight's landing goes: one that two flights share
 * goes on into the corner they are both by.
 */
export const landingAlong = (
  flight: Flight,
): readonly [from: number, to: number] => {
  const { along } = flightReach(flight);
  return flight.isShared ? [along[0], 1] : along;
};

/** What a flight takes of its room, and so much about it. */
export function shapeOf(flight: Flight, about = 0): Convex {
  const { along, out } = flightReach(flight);
  return patchBy(
    flight.side,
    [along[0] - about, along[1] + about],
    [out[0] - about, out[1] + about],
  );
}

/** The flights behind the doors on the sides `hasDoor` says. */
export function flightsBehind(hasDoor: readonly boolean[]): Flight[] {
  // Doors being by the south and east ends of their walls, those of the east
  // and the south wall come out at one corner.
  const isShared = hasDoor[0] === true && hasDoor[1] === true;
  return CORNERS.filter((side) => hasDoor[side] === true).map((side) => {
    const isBoth = isShared && side < 2;
    return {
      side,
      at: BEHIND_DOOR,
      landing: isBoth ? 1 - BEHIND_DOOR : STEPS_DOWN.landing,
      isShared: isBoth,
    };
  });
}

/** How high a flight is at `at`, from its floor's own level; null off it. */
export function heightOn(flight: Flight, at: InRoom): number | null {
  const [along, out] = fromSide(flight.side, at);
  const reach = flightReach(flight);
  const isLanding = out <= flight.landing;
  const [from, to] = isLanding ? landingAlong(flight) : reach.along;
  if (along < from || along > to) return null;
  if (out < reach.out[0] || out > reach.out[1]) return null;
  return isLanding ? 0 : (BED * (out - flight.landing)) / STEPS_RUN;
}

/** The lines a flight's two rails are over. */
export function railsOf(flight: Flight): Segment[] {
  const { along, out } = flightReach(flight);
  const near = flight.isShared ? flight.landing : 0;
  return along.map((on) => ({
    a: offSide(flight.side, on, near),
    b: offSide(flight.side, on, out[1]),
  }));
}

if (STEPS_DOWN.wide > DOORWAY_CUT.to - DOORWAY_CUT.from) {
  throw new RangeError('A landing wider than its door');
}
