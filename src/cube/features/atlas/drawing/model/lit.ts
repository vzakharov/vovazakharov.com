import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Square } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import type { Step } from '@/cube/entities/world';

import { isLeftTo, lesserOf, type Shown, type Trod, type Way } from './shown';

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

export type Box = Cornered & Sized;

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

/**
 * What of the rooms `shown` stood in, or only seen, is lit when only the paths
 * through them are: the middle of each, and the way between the middles of two
 * open to each other, narrower through a door.
 */
export function* litIn(shown: readonly Shown[], trod: Trod): Generator<Box> {
  for (const { at, trod: known, ways } of shown) {
    if (known === trod) yield reach(at, [1, 0], [-LIT_TO, LIT_TO]);
    for (const way of ways) {
      if (isLeftTo(way) || !isLitThrough(way)) continue;
      const { step, drawn, beyond } = way;
      if (lesserOf(known, beyond) !== trod) continue;
      const across = drawn === null ? MIDDLE : LIT_THROUGH_DOOR;
      yield reach(at, step, [-LIT_TO, 1 + LIT_TO], { across });
    }
  }
}
