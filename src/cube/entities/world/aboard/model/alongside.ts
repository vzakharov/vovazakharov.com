/** What there is to stand on and to walk into where trains are, whether they go or stand. */
import { keptIn } from '@/kernel/shared/cache';

import {
  type Convex,
  type Footing,
  isInReach,
  LEVEL_FLOOR,
  linesOutside,
  type Segment,
  type WithFooting,
  without,
} from '../../footing';
import type { Spot } from '../../line';
import { METRO_FLOOR } from '../../metro';
import { type InRoom, type Room, roomKey } from '../../room';
import { fromCarriage } from '../../train';
import { type Barrier, type Coach, coachFloors, wallsOf } from './coach';

type FootingOf = WithFooting['footingOf'];

const inRoom = (room: Room, [x, y]: Spot): InRoom => ({
  u: x - Number(room.x),
  v: y - Number(room.y),
});

/** All of a carriage that is in the way, where it is in the world. */
const barriersOf = (coach: Coach): Barrier[] =>
  [...wallsOf(coach), ...coach.fittings].map(([from, to]) => [
    fromCarriage(coach, from),
    fromCarriage(coach, to),
  ]);

/** Those of `barriers` whose middles are in `room`, so that each is one room's. */
const railsIn = (room: Room, barriers: readonly Barrier[]): Segment[] =>
  barriers
    .map(([from, to]) => ({ a: inRoom(room, from), b: inRoom(room, to) }))
    .filter(({ a, b }) =>
      (['u', 'v'] as const).every(
        (axis) => Math.floor((a[axis] + b[axis]) / 2) === 0,
      ),
    );

/** `footing` with `rails` in the way in it, and level wherever `floors` are. */
function flooredBy(
  footing: Footing,
  rails: readonly Segment[],
  floors: readonly Convex[],
): Footing {
  const { ledges } = footing;
  let { sunk, given } = footing;
  for (const floor of floors) {
    sunk = without(sunk, floor);
    given = without(given, floor);
  }
  return {
    ...footing,
    sunk,
    given,
    ledges: linesOutside(ledges, floors),
    rails: [...footing.rails, ...rails],
  };
}

/**
 * `footingOf` with `coaches` standing on their tracks for an instant: their
 * floors level with the platforms', and one with them where a door is open,
 * their walls in everyone's way.
 */
export function besideCoaches(
  footingOf: FootingOf,
  coaches: readonly Coach[],
): FootingOf {
  if (coaches.length === 0) return footingOf;
  const barriers = coaches.flatMap((coach) => barriersOf(coach));
  const floors = coaches.flatMap((coach) =>
    coachFloors(coach).map((floor) =>
      floor.map((corner) => fromCarriage(coach, corner)),
    ),
  );
  const kept = new Map<string, Footing>();
  return (room) =>
    keptIn(kept, roomKey(room), () => {
      const footing = footingOf(room);
      if (room.n !== METRO_FLOOR) return footing;
      const rails = railsIn(room, barriers);
      const level = floors
        .map((floor) => floor.map((corner) => inRoom(room, corner)))
        .filter((floor) => isInReach(floor));
      return rails.length === 0 && level.length === 0
        ? footing
        : flooredBy(footing, rails, level);
    });
}

/** A carriage with its doors shut: nothing outside it is in reach of who is in it, so nothing outside it is told. */
export function shutIn(
  coach: Coach,
): Record<'isOpenEast' | 'isOpenSouth', () => boolean> & WithFooting {
  const barriers = barriersOf(coach);
  return {
    isOpenEast: () => true,
    isOpenSouth: () => true,
    footingOf: (room) => ({ ...LEVEL_FLOOR, rails: railsIn(room, barriers) }),
  };
}
