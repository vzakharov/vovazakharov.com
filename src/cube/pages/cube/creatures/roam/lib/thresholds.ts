import { smoothstep } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type Ajar,
  type Facing,
  type InRoom,
  type Passing,
  type Setting,
  STEPS,
  wallAcross,
} from '@/cube/entities/world';

/** Where one steps over a wall's line into a room, or out of it. */
export type Threshold = {
  /** On the line itself, and straight before it, clear of whatever swings there. */
  on: InRoom;
  inside: InRoom;
  /** The unit direction from the one to the other, into the room. */
  inwards: InRoom;
};

/** Where along an opening that has no door it is gone through, clear of the pillars. */
const gaps = rollWith(
  roll.over(
    roll.key({ n: roll.int, x: roll.big, y: roll.big }),
    roll.over(roll.key(['east', 'south']), roll.uniform(0.3, 0.7)),
  ),
  (path) => pathHash('0')(`cube/creatures/gap/${path}`),
);

/** How far into a room the leaf that swung into it is passed, and how near any other opening is walked straight at. */
const PAST_LEAF = 0.25;
const PAST_LINE = 0.15;

/** The middle of the way through `passing`, along its wall. */
const crossedAt = ({ n, x, y, isEast, hasLeaf }: Passing): number =>
  hasLeaf
    ? (DOORWAY_CUT.from + DOORWAY_CUT.to) / 2
    : gaps.at({ n, x, y }).at(isEast ? 'east' : 'south');

/** The threshold of `passing` in the room it leads into, or in the one it leads out of, whichever `isInto` says. */
export function thresholdOf(passing: Passing, isInto: boolean): Threshold {
  const { isEast, toward, hasLeaf } = passing;
  const along = crossedAt(passing);
  // Into the room east or south of the wall, whose own frame starts at it.
  const isFar = isInto === (toward === 1);
  const [line, way] = isFar ? [0, 1] : [1, -1];
  const off = line + way * (hasLeaf && isInto ? PAST_LEAF : PAST_LINE);
  return isEast
    ? {
        on: { u: line, v: along },
        inside: { u: off, v: along },
        inwards: { u: way, v: 0 },
      }
    : {
        on: { u: along, v: line },
        inside: { u: along, v: off },
        inwards: { u: 0, v: way },
      };
}

/** Every way out of a room, open or through a door, and whether it is a door. */
export const waysOut = ({
  room,
  closed,
  doors,
}: Setting): Array<Threshold & { hasLeaf: boolean }> =>
  STEPS.flatMap((step, side) => {
    const hasLeaf = doors[side] === true;
    if (closed[side] === true && !hasLeaf) return [];
    const [east, south] = step;
    const passing: Passing = {
      ...wallAcross(room, step),
      toward: east + south > 0 ? 1 : -1,
      hasLeaf,
    };
    return [{ ...thresholdOf(passing, false), hasLeaf }];
  });

/** When a door that is walked through starts to swing and stands open, and when it falls shut again, in seconds from the step over its line. */
const SWINGS = { opens: -4.2, open: -1.6, falls: 7.5, shut: 9 } as const;

/** Whether a door gone through at second `at` is off its latch at `t`. */
export const isSwinging = (at: number, t: number): boolean =>
  t > at + SWINGS.opens && t < at + SWINGS.shut;

/** The door in `way`, gone through at second `at`, as it stands at `t`. */
export const swung = (way: Facing, at: number, t: number): Ajar => ({
  ...way,
  angle:
    (Math.PI / 2) *
    smoothstep(at + SWINGS.opens, at + SWINGS.open, t) *
    (1 - smoothstep(at + SWINGS.falls, at + SWINGS.shut, t)),
});
