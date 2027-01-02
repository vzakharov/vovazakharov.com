import { clamp01 } from '@/scene/shared/lib/ease';

import type { Quad, Stuff, Vec3 } from '@/cube/entities/world';

import { HER_INK } from '../config/ink';
import { carried, hoopAt, hose, type Loop, rounded, THIN } from './loops';
import { type Flat, lineOf, thinned } from './pens';
import { type Bearing, headMoving } from './pose';
import { isOnFace, onFace } from './skull';
import { type Drafting, type Moving, penned, spotCarried } from './surface';

/** The mass of it behind her head, by how far down the sheet: its left edge, its right one, and how deep it is. */
const MASS: readonly Loop[] = (
  [
    [498, 360, 590, 46],
    [525, 296, 640, 80],
    [570, 270, 682, 102],
    [620, 263, 676, 112],
    [690, 268, 655, 112],
    [760, 298, 634, 104],
    [830, 332, 612, 88],
    [890, 368, 582, 62],
    [925, 404, 552, 34],
  ] as const
).map(([down, left, right, deep]) =>
  hoopAt([(left + right) / 2, down], (right - left) / 2, deep, -50),
);

const BUN: readonly Loop[] = (
  [
    [412, 26, 20],
    [424, 54, 40],
    [448, 78, 56],
    [478, 86, 62],
    [508, 78, 58],
    [535, 52, 40],
  ] as const
).map(([down, half, deep]) => hoopAt([541, down], half, deep, -18));

/** The three ends of the wing that sticks out at the right, and the loop at the left with a hole of bare air under it. */
const TUFTS: ReadonlyArray<readonly Loop[]> = [
  hose([
    [575, 486, 28, -20],
    [630, 520, 28, -24],
    [672, 562, 24, -28],
    [697, 602, 15, -30],
  ]),
  hose([
    [585, 535, 26, -10],
    [630, 575, 26, -14],
    [662, 606, 23, -18],
    [677, 630, 14, -20],
  ]),
  hose([
    [598, 590, 24, -6],
    [630, 620, 23, -10],
    [650, 646, 19, -14],
    [660, 668, 11, -16],
  ]),
  hose([
    [275, 690, 13, -20],
    [276, 640, 15, -20],
    [277, 580, 16, -20],
    [282, 526, 17, -20],
    [300, 486, 18, -18],
    [330, 463, 17, -16],
  ]),
  hose([
    [330, 463, 17, -16],
    [342, 476, 16, -12],
    [338, 500, 16, -10],
    [326, 540, 18, -10],
    [312, 590, 18, -12],
  ]),
  hose([
    [334, 468, 15, -16],
    [372, 464, 15, -18],
    [415, 465, 16, -20],
    [462, 476, 18, -20],
  ]),
];

/** The long locks: one down the left over her shoulder, and what of that was drawn over the purple, and two down the right. */
const LEFT_LOCK = hose([
  [300, 690, 24, 4],
  [310, 760, 28, 22],
  [326, 830, 30, 42],
  [350, 900, 30, 62],
  [374, 950, 29, 76],
  [389, 985, 24, 82],
]);
const LOCK_ON_PURPLE = hose([
  [386, 984, 17, 84],
  [395, 1028, 16, 86],
  [402, 1060, 14, 87],
  [404, 1070, 8, 87],
]);
const RIGHT_LOCKS = [
  hose([
    [650, 676, 19, -10],
    [668, 730, 22, 0],
    [684, 790, 23, 12],
    [699, 840, 21, 20],
    [706, 864, 13, 24],
  ]),
  hose([
    [640, 740, 14, 0],
    [660, 810, 17, 10],
    [680, 860, 17, 18],
    [693, 886, 13, 22],
  ]),
];

/** The fringe where it was drawn over the skin: the pen's own line, what of it crosses her face. */
const FRINGE = (() => {
  const strokes: Flat[][] = [[]];
  for (const point of thinned(lineOf('hair'), 24)) {
    if (isOnFace(point, 3)) strokes.at(-1)?.push(point);
    else if (strokes.at(-1)?.length !== 0) strokes.push([]);
  }
  return strokes
    .filter((stroke) => stroke.length > 1)
    .map((stroke, nth) =>
      stroke.map((point) => onFace(point, 3 + (nth % 3) * 0.5)),
    );
})();

/** How thick the pen of it is, in pixels. */
const PEN = 31;

/** From how far down the sheet a lock hangs free, and how far down its end is. */
const HANGS_FROM = 660;
const ENDS_AT = 1070;

/** A lock hanging as `pose` has it swung. */
const hung =
  ({ swing, fly }: Bearing): Moving =>
  ([x, y, out]) => {
    const loose = clamp01((y - HANGS_FROM) / (ENDS_AT - HANGS_FROM));
    const way = x < 500 ? -1 : 1;
    const off: Vec3 = [
      (swing + way * fly) * loose * loose,
      -Math.hypot(swing, fly) * 0.35 * loose * loose,
      -fly * 0.3 * loose,
    ];
    return [x + off[0], y + off[1], out + off[2]];
  };

/** Her hair, all of it one piece. */
export function hair(drafting: Drafting, pose: Bearing): Quad[] {
  const head = headMoving(pose);
  const hanging = hung(pose);
  const stiff = (loops: readonly Loop[], stuff: Stuff, sides?: number) =>
    rounded(
      drafting,
      loops.map((loop) => carried(loop, head)),
      stuff,
      sides,
    );
  const loose = (loops: readonly Loop[], stuff: Stuff) =>
    stiff(
      loops.map((loop) => carried(loop, hanging)),
      stuff,
      THIN,
    );
  return [
    ...stiff(MASS, HER_INK.hair),
    ...stiff(BUN, HER_INK.hair),
    ...TUFTS.flatMap((tuft) => stiff(tuft, HER_INK.hair, THIN)),
    ...loose(LEFT_LOCK, HER_INK.hair),
    ...loose(LOCK_ON_PURPLE, HER_INK.hairOnPurple),
    ...RIGHT_LOCKS.flatMap((lock) => loose(lock, HER_INK.hair)),
    ...FRINGE.flatMap((stroke) =>
      penned(
        drafting,
        stroke.map((spot) => spotCarried(spot, head)),
        PEN,
        HER_INK.hairOnSkin,
      ),
    ),
  ];
}
