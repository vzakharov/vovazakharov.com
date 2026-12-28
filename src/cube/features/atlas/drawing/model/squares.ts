import type { Point, Square } from '@/scene/shared/lib/plane';

import { type Step, STEPS } from '@/cube/entities/world';

import {
  type Dimming,
  isDark,
  openAmong,
  type OpenTo,
  stepBack,
} from './fades';
import { type Box, LIT_TO, reach } from './lit';
import { isLeftTo, type Shown, type Trod } from './shown';

/** The whole of a side. */
const WHOLE_SIDE = { from: 0, to: 1 };
/** How far an edge of a room is from its middle, as a share of its side. */
const EDGE = 1 / 2;
/** The pixels a line between two rooms is wide. */
const SEAM = 1;

/** The rooms of `shown` stood in, or only seen, each the whole of its square. */
export const squaresIn = (shown: readonly Shown[], trod: Trod): Box[] =>
  shown
    .filter((room) => room.trod === trod)
    .map(({ at }) => reach(at, [1, 0], [-EDGE, EDGE], { across: WHOLE_SIDE }));

/** The lines between the rooms of `shown` open to each other with no door between them, by which they can be counted. */
export function* seamsIn(shown: readonly Shown[]): Generator<Box> {
  const openTo = openAmong(shown);
  for (const room of shown) {
    for (const way of room.ways) {
      const { step } = way;
      if (isLeftTo(way) || openTo(room, step) === undefined) continue;
      const half = SEAM / 2 / room.at.side;
      const deep = [EDGE - half, EDGE + half] as const;
      yield reach(room.at, step, deep, { across: WHOLE_SIDE });
    }
  }
}

/**
 * Whether a dark side of another room ends at the corner of `room` between its
 * sides on `one` and on `other`, with nothing between them on the way round by `one`.
 */
function isRounded(
  openTo: OpenTo,
  room: Shown,
  one: Step,
  other: Step,
): boolean {
  const beside = openTo(room, one);
  if (beside === undefined) return false;
  if (isDark(beside, other)) return true;
  const beyond = openTo(beside, other);
  return beyond !== undefined && isDark(beyond, stepBack(one));
}

/** The point `outs` from the middle of a square: so far on each step, in shares of its side. */
const outFrom = (
  { left, top, side }: Square,
  ...outs: ReadonlyArray<readonly [Step, number]>
): Point => ({
  x: left + side * outs.reduce((x, [[dx], far]) => x + dx * far, 1 / 2),
  y: top + side * outs.reduce((y, [[, dy], far]) => y + dy * far, 1 / 2),
});

/**
 * Where the light of the rooms `shown` goes out when each is lit whole: along
 * every side nobody has looked at, and round the end of such a side in the rooms
 * open to its own, or the light would break off short where they meet.
 */
export function* dimmedIn(shown: readonly Shown[]): Generator<Dimming> {
  const openTo = openAmong(shown);
  for (const room of shown) {
    const deep = [LIT_TO, EDGE] as const;
    for (const [i, one] of STEPS.entries()) {
      if (isDark(room, one)) {
        yield {
          ...reach(room.at, one, deep, { across: WHOLE_SIDE }),
          whole: outFrom(room.at, [one, LIT_TO]),
          gone: outFrom(room.at, [one, EDGE]),
          isRound: false,
        };
        continue;
      }
      // Each corner once, from the side a quarter turn before it.
      const other = STEPS[(i + 1) % STEPS.length] ?? one;
      if (isDark(room, other)) continue;
      const isCut =
        isRounded(openTo, room, one, other) ||
        isRounded(openTo, room, other, one);
      if (!isCut) continue;
      const [dx, dy] = other;
      const across =
        dx + dy > 0
          ? { from: 1 / 2 + LIT_TO, to: 1 }
          : { from: 0, to: 1 / 2 - LIT_TO };
      yield {
        ...reach(room.at, one, deep, { across }),
        whole: outFrom(room.at, [one, LIT_TO], [other, EDGE]),
        gone: outFrom(room.at, [one, EDGE], [other, EDGE]),
        isRound: true,
      };
    }
  }
}
