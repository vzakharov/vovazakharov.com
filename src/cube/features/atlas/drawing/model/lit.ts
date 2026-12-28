import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Square } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import type { Step } from '@/cube/entities/world';

import { isLeftTo, lesserOf, type Shown, type Trod } from './shown';

/** How far from its middle a room is lit, as a share of its side: two rooms shut to each other show apart, whether or not a wall is drawn between them. */
export const LIT_TO = 0.35;

/** The stretch of a wall that the light of its room lies along, from the wall's north or west end. */
const MIDDLE = { from: 1 / 2 - LIT_TO, to: 1 / 2 + LIT_TO };

/**
 * The doorway of a wall as the map has it, from the wall's north or west end.
 * The cube cuts it so near the corner that the light of a room would end halfway
 * across it, so here it is moved to end where that does.
 */
export const DOORWAY_DRAWN = {
  ...MIDDLE,
  from: MIDDLE.to - (DOORWAY_CUT.to - DOORWAY_CUT.from),
};

export type Box = Cornered & Sized;

/** What of a room whose square is `at` lies between `from` and `to` of a side from its middle on `step`, as wide as `across` of the wall there. */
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

/**
 * What of the rooms `shown` stood in, or only seen, is lit: the middle of each,
 * and the way between the middles of two open to each other, through a door no
 * wider than its doorway. A way is as well known as the lesser of its rooms.
 */
export function* litIn(shown: readonly Shown[], trod: Trod): Generator<Box> {
  for (const { at, trod: known, ways } of shown) {
    if (known === trod) yield reach(at, [1, 0], [-LIT_TO, LIT_TO]);
    for (const way of ways) {
      const { step, passing, drawn, beyond } = way;
      if (isLeftTo(way) || passing !== 'open' || beyond === null) continue;
      if (lesserOf(known, beyond) !== trod) continue;
      const across = drawn === null ? MIDDLE : DOORWAY_DRAWN;
      yield reach(at, step, [-LIT_TO, 1 + LIT_TO], { across });
    }
  }
}
