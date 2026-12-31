import {
  forward,
  type InRoomOf,
  plus,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import { type Aside, type Loose, middleAt } from '../../drawing';
import type { Spot } from '../../line';
import { CROWN, HEAD_WIDE, rightward, type Talker } from './talker';

/** What is flat in a room, and the way whoever reads it is, a way of length 1. */
export type Flat = InRoomOf & { outward: Vec3 };

/** A flat sheet in a room with a page on it. */
export type Sheet = Flat & {
  /** Where the page's `[0, 0]` is. */
  pinnedAt: Vec3;
  /** The ways its `x` and its `y` run, each of length 1. */
  across: Vec3;
  down: Vec3;
  /** The head its page is measured by, in room sides. */
  headWide: number;
};

/** Where `spot` of the page on `sheet` is, `forth` heads before it. */
export const spotOn = (
  { pinnedAt, across, down, outward, headWide }: Sheet,
  [x, y]: Spot,
  forth: number,
): Vec3 =>
  plus(
    plus(pinnedAt, times(across, x * headWide)),
    plus(times(down, y * headWide), times(outward, forth * headWide)),
  );

/** The sheet a bubble hung `aside` of `talker` is drawn on, from the full bubble's middle. */
export function sheetBy(talker: Talker, aside: Aside): Sheet {
  const { room, at: feet, yaw, scale } = talker;
  const crowned: Sheet = {
    room,
    pinnedAt: plus(feet, times(UP, CROWN * scale)),
    across: rightward(yaw),
    down: times(UP, -1),
    outward: forward(yaw),
    headWide: HEAD_WIDE * scale,
  };
  return { ...crowned, pinnedAt: spotOn(crowned, middleAt(aside), 0) };
}

/** The sheet of what hangs or has come loose of `sheet`: turned as it has turned on the page, and tumbled about its own upright. */
export function sheetOf(
  sheet: Sheet,
  { middle, remains, wheeled, tumbled }: Loose,
): Sheet {
  const { across, down, outward, headWide } = sheet;
  const mixed = (a: Vec3, b: Vec3, angle: number): Vec3 =>
    plus(times(a, Math.cos(angle)), times(b, Math.sin(angle)));
  const level = mixed(across, down, wheeled);
  return {
    ...sheet,
    pinnedAt: spotOn(sheet, middle, 0),
    across: mixed(level, outward, tumbled),
    down: mixed(down, times(across, -1), wheeled),
    outward: mixed(outward, times(level, -1), tumbled),
    headWide: headWide * remains,
  };
}
