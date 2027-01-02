import { lerp } from '@/scene/shared/lib/ease';

import { type Quad, unit } from '@/cube/entities/world';

import { HER_INK } from '../config/ink';
import {
  carried,
  hoopAt,
  type Loop,
  loopBetween,
  rounded,
  THIN,
} from './loops';
import { type Flat, lineOf, thinned } from './pens';
import { type Bearing, headMoving, hipsMoving } from './pose';
import { type Drafting, penned, type Spot, spotCarried } from './surface';

/** The egg of her head by how far down the sheet it is: its left edge, its right one, and how deep it is. */
const EGG: ReadonlyArray<
  readonly [down: number, left: number, right: number, deep: number]
> = [
  [527, 395, 455, 24],
  [533, 376, 490, 42],
  [545, 358, 520, 62],
  [575, 333, 566, 92],
  [620, 314, 601, 112],
  [680, 306, 627, 122],
  [740, 309, 635, 122],
  [800, 328, 630, 114],
  [850, 350, 613, 98],
  [890, 378, 590, 76],
  [920, 414, 562, 54],
  [940, 448, 520, 30],
];

const SKULL: readonly Loop[] = EGG.map(([down, left, right, deep]) =>
  hoopAt([(left + right) / 2, down], (right - left) / 2, deep),
);

/** The stray bump on her jaw, where the filling went over the edge. */
const JAW_BUMP: readonly Loop[] = [
  hoopAt([574, 862], 15, 16, 8),
  hoopAt([575, 890], 15, 16, 8),
  hoopAt([576, 904], 8, 9, 8),
];

/** Her neck, from under the jaw down into the arch. */
const NECK: readonly Loop[] = [
  hoopAt([518, 885], 46, 44),
  hoopAt([519, 940], 42, 42),
  hoopAt([515, 985], 40, 42),
  hoopAt([513, 1010], 38, 42),
];

/** What row `at` of the egg holds `down` the sheet, straight between its entries. */
function eggAt(
  down: number,
): readonly [left: number, right: number, deep: number] {
  const nth = EGG.findIndex(([here]) => here >= down);
  const [from, to] = [EGG[Math.max(0, nth - 1)], EGG[nth] ?? EGG.at(-1)];
  if (!from || !to) return [0, 0, 0];
  const share = to[0] === from[0] ? 0 : (down - from[0]) / (to[0] - from[0]);
  return [
    lerp(from[1], to[1], share),
    lerp(from[2], to[2], share),
    lerp(from[3], to[3], share),
  ];
}

/** How far out of the sheet her face is at `[x, y]` of it. */
function faceOut(x: number, y: number): number {
  const [left, right, deep] = eggAt(y);
  const across = (2 * x - left - right) / Math.max(1, right - left);
  return deep * Math.sqrt(1 - Math.min(0.96, Math.abs(across)) ** 2);
}

/** The place on her face `[x, y]` of the sheet is, `proud` of it by pixels. */
export function onFace([x, y]: Flat, proud = 3): Spot {
  const [dx, dy] = [
    faceOut(x - 6, y) - faceOut(x + 6, y),
    faceOut(x, y - 12) - faceOut(x, y + 12),
  ];
  return {
    at: [x, y, faceOut(x, y) + proud],
    out: unit([dx / 12, dy / 24, 1]),
    drawn: [x, y, 0],
  };
}

/** Whether `[x, y]` of the sheet is on her face, and `inside` the edge of it by so many pixels. */
export function isOnFace([x, y]: Flat, inside = 9): boolean {
  const [left, right] = eggAt(y);
  return y > 532 && y < 925 && x > left + inside && x < right - inside;
}

const GONE_OVER = thinned(lineOf('skin'), 64)
  .filter((point) => isOnFace(point))
  .map((point) => onFace(point, 2));

/** How the neck gives way between the arch it stands on and the head it holds: wholly the one's at its foot, and the other's at its top. */
const NECK_TURNS = [1, 1, 0.45, 0] as const;

/** Her head, bare as an egg, on the neck that stands right on her trousers. */
export function skull(drafting: Drafting, pose: Bearing): Quad[] {
  const [head, hips] = [headMoving(pose), hipsMoving(pose)];
  const turned = (loops: readonly Loop[]) =>
    loops.map((loop) => carried(loop, head));
  const neck = NECK.map((loop, nth) =>
    loopBetween(carried(loop, hips), carried(loop, head), NECK_TURNS[nth] ?? 0),
  );
  return [
    ...rounded(drafting, turned(SKULL), HER_INK.skin),
    ...rounded(drafting, turned(JAW_BUMP), HER_INK.skin, THIN),
    ...rounded(drafting, neck, HER_INK.skin, THIN),
    ...penned(
      drafting,
      GONE_OVER.map((spot) => spotCarried(spot, head)),
      9,
      HER_INK.skinAgain,
    ),
  ];
}
