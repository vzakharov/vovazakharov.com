import type { Square } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { type Step, STEPS } from '@/cube/entities/world';

import { type Box, litBehind, type LitShape, slopeAt } from './lit-shape';
import { byKey, openAmong, type OpenTo } from './open-to';
import {
  goneFrom,
  isLeftTo,
  lesserOf,
  type Shown,
  type Trod,
  type Way,
} from './shown';

/**
 * How far from its middle a room is lit when only the paths are, as a share of
 * its side: short of its walls, so that two rooms shut to each other show apart
 * even with no wall drawn between them. Light starts to go out there in either
 * style.
 */
export const LIT_TO = 0.35;

/** The stretch of a wall that the light of its room lies along, from the wall's north or west end. */
const MIDDLE = { from: 1 / 2 - LIT_TO, to: 1 / 2 + LIT_TO };

/** The way through a door, along its wall from the north or west end: narrower than a room's light, so that the two rooms show apart, and wider than the doorway. */
export const LIT_THROUGH_DOOR = { from: 0.2, to: 0.8 };

/**
 * The doorway of a wall as a map of the paths has it, along the wall as
 * `LIT_THROUGH_DOOR` is. The cube cuts it so near the corner that the light of a
 * room would end halfway across it, so here it is moved to end where the way
 * through it does.
 */
export const DOORWAY_DRAWN = {
  ...LIT_THROUGH_DOOR,
  from: LIT_THROUGH_DOOR.to - (DOORWAY_CUT.to - DOORWAY_CUT.from),
};

/** What lies between `from` and `to` of a side from a room's middle on `step`, as wide as `across` of the wall there; either may run past the room. */
export function reach(
  { left, top, side }: Square,
  [dx, dy]: Step,
  [from, to]: readonly [from: number, to: number],
  { across = MIDDLE } = {},
): Box {
  const [near, far] = [from * side, to * side];
  const start = (way: number) =>
    way === 0 ? across.from * side : side / 2 + (way > 0 ? near : -far);
  const long = (way: number) =>
    way === 0 ? (across.to - across.from) * side : far - near;
  return {
    left: left + start(dx),
    top: top + start(dy),
    width: long(dx),
    height: long(dy),
  };
}

/** Whether light goes on through an edge into the room beyond it. */
export const isLitThrough = (way: Way): way is Way & { beyond: Trod } =>
  way.passing === 'open' && way.beyond !== null;

/** How far off a wall the light of a room that only the paths are lit in stops. */
const LIT_OFF = 1 / 2 - LIT_TO;

/** How far along a wall from its middle light starts that a slanted wall ends there against, as far off that one as off any. */
const OFF_SLANT = LIT_OFF * Math.SQRT2;

/**
 * The stretch of a wall that light lies along where either half of it is gone:
 * clear of the slanted wall at its middle, and on past the corner, which no wall
 * comes to.
 */
const BY_HALF = [
  { from: -LIT_OFF, to: 1 / 2 - OFF_SLANT },
  { from: 1 / 2 + OFF_SLANT, to: 1 + LIT_OFF },
] as const;

/** Where the light of a room stops at the slanted walls across its corners, as far off as at any other. */
export const litWithin = ({ less }: Shown): LitShape['within'] =>
  less.map((cut) => slopeAt(cut, LIT_OFF));

const [EAST, SOUTH] = STEPS;

/** How well the ground round the south-east corner of `room` is known, as the worst known of the four rooms there; null unless each is open to the next. */
function groundBy(openTo: OpenTo, room: Shown): Trod | null {
  const east = openTo(room, EAST);
  const south = openTo(room, SOUTH);
  if (east === undefined || south === undefined) return null;
  const across = openTo(east, SOUTH);
  if (across === undefined || openTo(south, EAST) !== across) return null;
  return lesserOf(
    lesserOf(room.trod, east.trod),
    lesserOf(south.trod, across.trod),
  );
}

/**
 * What of the rooms `shown` stood in, or only seen, is lit when only the paths
 * through them are: the middle of each, the corners slanted walls add to it,
 * the way between the middles of two open to each other, narrower through a
 * door or past half a wall, and all the ground between the middles of four
 * round a corner no wall comes to, each open to the next.
 */
export function* litIn(
  shown: readonly Shown[],
  trod: Trod,
): Generator<LitShape> {
  const rooms = byKey(shown);
  const openTo = openAmong(rooms);
  for (const room of shown) {
    const { at, trod: known, ways, more } = room;
    const within = litWithin(room);
    if (known === trod) {
      yield { ...reach(at, [1, 0], [-LIT_TO, LIT_TO]), within };
      for (const cut of more) yield litBehind(cut, LIT_OFF);
    }
    if (groundBy(openTo, room) === trod) {
      // To the middle of the room across the corner; a slanted wall joins two others, so none comes near.
      const across = { from: 1 / 2, to: 3 / 2 };
      yield { ...reach(at, EAST, [0, 1], { across }), within: [] };
    }
    for (const way of ways) {
      const { step: on, beyond: past } = way;
      if (past !== null && lesserOf(known, past) === trod) {
        for (const half of goneFrom(way)) {
          const across = BY_HALF[half];
          yield { ...reach(at, on, [LIT_TO, 1 / 2], { across }), within };
        }
      }
      if (isLeftTo(way) || !isLitThrough(way)) continue;
      const { step, drawn, beyond, next } = way;
      if (lesserOf(known, beyond) !== trod) continue;
      const across = drawn === null ? MIDDLE : LIT_THROUGH_DOOR;
      const beside = rooms.get(next);
      yield {
        ...reach(at, step, [-LIT_TO, 1 + LIT_TO], { across }),
        within: [...within, ...(beside === undefined ? [] : litWithin(beside))],
      };
    }
  }
}
