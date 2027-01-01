import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { blended, minus, plus, type Vec3 } from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';

import { offSheet, type OnSheet, PAPER_PIXEL } from '../../../scene';
import {
  ANKLES,
  HER_PIXEL,
  type OnMark,
  type Part,
  type Putting,
  standing,
} from '../../figure';

/** How much of her is off the paper, 0 to 1: either foot, the arch with the head on it, and her hair. */
export type Off = Record<'left' | 'right' | 'arch' | 'hair', number>;

/** Where the climb is: the sheet, and where and how she stands before it. */
export type Between = OnSheet & OnMark;

/** How far off its wall what has just left the paper is, and how much of its depth it has there. */
const JUST_OFF = 0.002;
const FLAT = 0.07;

/** The middle of the sheet, in its own pixels. */
const SHEET_MIDDLE = [560, 800] as const;

/** Where a point of hers is while it is on the paper. */
const onPaper =
  (spot: PinSpot): Putting =>
  ([x, y, out]) =>
    offSheet(spot, [
      JUST_OFF + out * FLAT * PAPER_PIXEL,
      spot.hungAt + (SHEET_MIDDLE[1] - y) * PAPER_PIXEL,
      (SHEET_MIDDLE[0] - x) * PAPER_PIXEL,
    ]);

/** How high a foot goes over whatever is under the sheet, on its way from that to the floor. */
const OVER = 0.075;

/** Where on the sheet her legs end and the arch is whole, and where between them one leg becomes the other. */
const ARCH = 1090;
const MIDWAY = [430, 720] as const;

/** How much of whatever was at `drawn` is off the paper: a leg as much as its foot at the one end, and as the arch at the other. */
function offAt({ left, right, arch }: Off, [x, y]: Vec3): number {
  const up = clamp01((ANKLES.left[1] - y) / (ANKLES.left[1] - ARCH));
  return lerp(lerp(left, right, smoothstep(...MIDWAY, x)), arch, up);
}

/** How much sooner than down to the floor she is out from the wall, and how much later she is as wide as she is: a stall's doorway is narrow. */
const AHEAD = 1.7;
const SQUEEZED = 3.4;

/** Her on her way from `from` on the paper to `to` on the floor, `off` of it done: out over the pan first, and wide the last. */
function onWay(
  { facing }: PinSpot,
  [from, to]: readonly [Vec3, Vec3],
  off: number,
): Vec3 {
  const way = minus(to, from);
  const out = way[0] * facing.u + way[2] * facing.v;
  const along = way[2] * facing.u - way[0] * facing.v;
  const share = clamp01(off);
  const [outs, alongs] = [
    (1 - (1 - share) ** AHEAD) * out,
    share ** SQUEEZED * along,
  ];
  return plus(from, [
    facing.u * outs - facing.v * alongs,
    share * way[1] + OVER * Math.sin(Math.PI * share) ** 2,
    facing.v * outs + facing.u * alongs,
  ]);
}

const between =
  ({ spot, mark }: Between, offOf: (drawn: Vec3) => number): Putting =>
  (point, drawn) =>
    onWay(
      spot,
      [onPaper(spot)(point, drawn), standing(mark)(point, drawn)],
      offOf(drawn),
    );

/** The middle of her hair, on the sheet, and how high it goes on its way through the air. */
const HAIR_MIDDLE: Vec3 = [520, 420, 0];
const TOSSED = 0.07;

/** How much later than it is there it is as big as it is, being wider than that doorway. */
const GROWS = 7;

/** Her hair in the air, turning over from the way the sheet looks to the way she does. */
function tossed({ spot, mark }: Between, off: number, rides: Putting): Putting {
  const from = onPaper(spot)(HAIR_MIDDLE, HAIR_MIDDLE);
  const to = rides(HAIR_MIDDLE, HAIR_MIDDLE);
  const at = blended(from, to, off);
  const sheetYaw = Math.atan2(spot.facing.v, spot.facing.u);
  const big = lerp(PAPER_PIXEL, HER_PIXEL, off ** GROWS);
  const turned = standing(
    { u: 0, v: 0, yaw: lerp(sheetYaw, mark.yaw, off) },
    big,
  );
  const middle = turned(HAIR_MIDDLE, HAIR_MIDDLE);
  const high = TOSSED * Math.sin(Math.PI * off);
  const deep = lerp(FLAT, 1, off);
  return ([x, y, out], drawn) => {
    const way = minus(turned([x, y, out * deep], drawn), middle);
    return plus(plus(at, [0, high, 0]), way);
  };
}

/** Where each part of her is, so much of it being `off` the paper. */
export function placesOf(where: Between, off: Off): (part: Part) => Putting {
  const body = between(where, (drawn) => offAt(off, drawn));
  const hair = off.hair >= 1 ? body : tossed(where, off.hair, body);
  return (part) => (part === 'hair' ? hair : body);
}
