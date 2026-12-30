import {
  forward,
  type InRoomOf,
  plus,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import { type Aside, middleAt, type Scrap, type Spot } from '../../drawing';
import { CROWN, HEAD_WIDE, rightward, type Talker } from './talker';

/** A flat sheet in a room with a page on it. */
export type Sheet = InRoomOf & {
  /** Where the page's `[0, 0]` is. */
  origin: Vec3;
  /** The ways its `x` and its `y` run, and the way whoever reads it is, each of length 1. */
  across: Vec3;
  down: Vec3;
  facing: Vec3;
  /** The head its page is measured by, in room sides. */
  head: number;
};

/** Where `spot` of the page on `sheet` is, `forth` heads before it. */
export const spotOn = (
  { origin, across, down, facing, head }: Sheet,
  [x, y]: Spot,
  forth: number,
): Vec3 =>
  plus(
    plus(origin, times(across, x * head)),
    plus(times(down, y * head), times(facing, forth * head)),
  );

/** The sheet a bubble hung `aside` of `talker` is drawn on, from the full bubble's middle. */
export function sheetBy(talker: Talker, aside: Aside): Sheet {
  const { room, at: feet, yaw, scale } = talker;
  const crowned: Sheet = {
    room,
    origin: plus(feet, times(UP, CROWN * scale)),
    across: rightward(yaw),
    down: times(UP, -1),
    facing: forward(yaw),
    head: HEAD_WIDE * scale,
  };
  return { ...crowned, origin: spotOn(crowned, middleAt(aside), 0) };
}

/** The sheet of `scrap`, torn off `sheet`: turned as it has turned on the page, and tumbled about its own upright. */
export function sheetOf(
  sheet: Sheet,
  { middle, size, turned, tumbled }: Scrap,
): Sheet {
  const { across, down, facing, head } = sheet;
  const mixed = (a: Vec3, b: Vec3, angle: number): Vec3 =>
    plus(times(a, Math.cos(angle)), times(b, Math.sin(angle)));
  const level = mixed(across, down, turned);
  return {
    ...sheet,
    origin: spotOn(sheet, middle, 0),
    across: mixed(level, facing, tumbled),
    down: mixed(down, times(across, -1), turned),
    facing: mixed(facing, times(level, -1), tumbled),
    head: head * size,
  };
}
