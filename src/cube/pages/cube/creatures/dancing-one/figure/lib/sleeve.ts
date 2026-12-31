import { blended, type Quad, type Vec3 } from '@/cube/entities/world';

import {
  centroid,
  type Drafting,
  GREEN_PAPER,
  GREEN_PEN,
  HOLLOW,
  inked,
  inkedRound,
  lid,
  tube,
} from './line';
import type { Body, Side } from './pose';
import { asDrawn, type OnSheet, SHEET_FOOT, STANCE_MIDDLE } from './sheet';

/** The two lines its chest is what is left between, each the one side of a sleeve on the sheet and a brace now, before and behind. */
const BRACES: Readonly<Record<Side, readonly OnSheet[]>> = {
  left: [
    [360, 815],
    [415, 893],
    [470, 948],
    [523, 992],
    [540, 1045],
  ],
  right: [
    [532, 636],
    [585, 740],
    [640, 850],
    [670, 950],
    [676, 1030],
  ],
};

export const brace = (drafting: Drafting, which: Side): Quad[] =>
  [34, -34].flatMap((ahead) =>
    inked(
      drafting,
      BRACES[which].map((at) => asDrawn(at, ahead)),
      GREEN_PEN,
    ),
  );

/** A sleeve on the sheet: where it hangs from, and its corners there, over and under, and at its open end, over and under. */
type Sleeve = { from: OnSheet; corners: readonly OnSheet[]; way: 1 | -1 };

export const SLEEVES: Readonly<Record<Side, Sleeve>> = {
  left: {
    from: [456, 917],
    corners: [
      [390, 842],
      [523, 992],
      [187, 1145],
      [120, 978],
    ],
    way: -1,
  },
  right: {
    from: [607, 900],
    corners: [
      [547, 778],
      [667, 1023],
      [955, 630],
      [860, 500],
    ],
    way: 1,
  },
};

/** How far a sleeve is raised, and swung forward, in radians. */
type Swung = { liftedBy: number; swungOut: number };

/** Where the point `at` of a sleeve is, `ahead` of its middle, with that raised by `raised` and swung forward by `reach`. */
export function sleeved(
  { from, way }: Sleeve,
  at: OnSheet,
  ahead: number,
  { liftedBy: raised, swungOut: reach }: Swung,
): Vec3 {
  const [x, y] = [at[0] - from[0], from[1] - at[1]];
  const [cos, sin] = [Math.cos(raised), way * Math.sin(raised)];
  const [out, high] = [x * cos - y * sin, x * sin + y * cos];
  const along = way * out;
  return [
    along * Math.sin(reach) + ahead * Math.cos(reach),
    SHEET_FOOT - from[1] + high,
    from[0] -
      STANCE_MIDDLE +
      way * (along * Math.cos(reach) - ahead * Math.sin(reach)),
  ];
}

export function sleeve(drafting: Drafting, which: Side, body: Body): Quad[] {
  const cut = SLEEVES[which];
  const { reach } = body;
  const turn = { liftedBy: body[`${which}Sleeve`], swungOut: reach };
  const [over = cut.from, under = cut.from, low = cut.from, high = cut.from] =
    cut.corners;
  const ring = (a: OnSheet, b: OnSheet, deep: number): Vec3[] => [
    sleeved(cut, a, deep, turn),
    sleeved(cut, b, deep, turn),
    sleeved(cut, b, -deep, turn),
    sleeved(cut, a, -deep, turn),
  ];
  const [shoulder, end] = [ring(over, under, 44), ring(high, low, 66)];
  const up = end.map((corner, i) =>
    blended(corner, shoulder[i] ?? corner, 0.1),
  );
  const inside = centroid(shoulder);
  return [
    ...tube(drafting, [shoulder, end], GREEN_PAPER),
    ...lid(drafting, shoulder, centroid(end), GREEN_PAPER),
    ...lid(drafting, up, inside, HOLLOW),
    ...inkedRound(drafting, shoulder, GREEN_PEN),
    ...inkedRound(drafting, end, GREEN_PEN),
    ...shoulder.flatMap((corner, i) =>
      inked(drafting, [corner, end[i] ?? corner], GREEN_PEN),
    ),
  ];
}
