import type { WithSpeed } from '@/kernel/shared/typings';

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
  type WallMounted,
} from '@/cube/entities/world';
import type { Kicking, Trailing } from '@/cube/features/creatures';

/** Where a wall's line is stepped over. */
export type Crossed = {
  /** On the line itself, and straight before it, clear of whatever swings there. */
  on: InRoom;
  inside: InRoom;
};

/** Where one steps over a wall's line into a room, or out of it. */
export type Threshold = Crossed & {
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
    ? DOORWAY_CUT.middle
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

/** A way out as what one stands before. */
export const mountedAs = ({ on, inwards }: Threshold): WallMounted => ({
  at: on,
  facing: inwards,
});

/** Where one who goes through a door is as that starts to swing, stands open, starts to fall to and is shut, in room sides past its line. */
const SWINGS = { opens: -0.21, open: -0.08, falls: 0.375, shut: 0.45 };

/** The same of a door kicked open, which is not touched before a foot is at it. */
const KICKED: typeof SWINGS = { ...SWINGS, opens: -0.034, open: -0.011 };

/** Someone going through a door, over its line at second `crosses`, at so many room sides a second, the last of them as many behind as it `trails`. */
type Crossing = WithSpeed & Trailing & Kicking & { crosses: number };

/** The seconds a door gone through swings at. */
export function swingsOf({
  crosses,
  speed,
  trails,
  kicks = false,
}: Crossing): typeof SWINGS {
  const at = (off: number): number => crosses + off / speed;
  const { opens, open, falls, shut } = kicks ? KICKED : SWINGS;
  return {
    opens: at(opens),
    open: at(open),
    falls: at(falls + trails),
    shut: at(shut + trails),
  };
}

/** The door in `way`, gone through as `crossing` says, as it stands at `t`; null while it is shut. */
export function swung(way: Facing, crossing: Crossing, t: number): Ajar | null {
  const { opens, open, falls, shut } = swingsOf(crossing);
  if (t <= opens || t >= shut) return null;
  const angle =
    (Math.PI / 2) *
    smoothstep(opens, open, t) *
    (1 - smoothstep(falls, shut, t));
  return { ...way, angle };
}
