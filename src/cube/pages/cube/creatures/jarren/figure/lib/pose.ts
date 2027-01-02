import { lerp } from '@/scene/shared/lib/ease';
import { mixing } from '@/scene/shared/lib/mixing';

import { minus, plus, type Vec3 } from '@/cube/entities/world';
import { about, heading, turned } from '@/cube/features/happenings';

import type { Moving, Putting } from './surface';

/** A pixel of the drawing, in room sides, once she stands in the room. */
export const HER_PIXEL = 0.0003;

/** Left and right are the sheet's: her own are the other way round. */
export const FOOT_SIDES = ['left', 'right'] as const;
export type Side = (typeof FOOT_SIDES)[number];

/** Where her ankles are on the sheet, and how far down it the floor she stands on is. */
export const ANKLES: Readonly<Record<Side, Vec3>> = {
  left: [395, 1440, 0],
  right: [790, 1420, 0],
};
const SOLES_AT = 1568;
const MIDDLE = (ANKLES.left[0] + ANKLES.right[0]) / 2;

/** How far her ankles are apart as she stands, in room sides. */
export const HER_STRIDE = (ANKLES.right[0] - ANKLES.left[0]) * HER_PIXEL;

/** How far down the left toe points on the sheet, in radians, and how much higher that foot is drawn than it stands. */
const DRAWN_TIP = 0.488;
const DRAWN_HIGH = 8;

/**
 * How she holds herself, off how she is drawn. A foot is off its place by
 * pixels: along the line of her feet, `Up`, and `Ahead`, the way she faces;
 * its `Tip` is how far its toe points down, by radians, and its `Turn` how far
 * that is swung to where she faces. The hips, and the whole arch with them, are
 * off by pixels too, and `lean` to the sheet's right, `bow` forward and `twist`
 * by radians, as the head does by `turn`, `nod` and `tilt`; `stretch` is how
 * much longer her neck is.
 */
const POSE = [
  'leftAlong',
  'leftUp',
  'leftAhead',
  'leftTip',
  'leftTurn',
  'rightAlong',
  'rightUp',
  'rightAhead',
  'rightTip',
  'rightTurn',
  'hipsAlong',
  'hipsUp',
  'hipsAhead',
  'lean',
  'bow',
  'twist',
  'turn',
  'nod',
  'tilt',
  'stretch',
  'brow',
  'gape',
  'lids',
  'spin',
  'swing',
  'fly',
] as const;

/**
 * `brow` lifts the brows' high end, by pixels; `gape` is 1 with her mouth wide
 * open and `lids` with her eyes shut; `spin` is how far round the left eye has
 * gone, in radians; `swing` is how far the ends of her hair hang to the sheet's
 * right, and `fly` how far they stand off her, by pixels.
 */
export type Bearing = Readonly<Record<(typeof POSE)[number], number>>;

/** Herself as on the sheet, her left toe down over the edge of it. */
export const DRAWN_POSE: Bearing = {
  leftAlong: 0,
  leftUp: 0,
  leftAhead: 0,
  leftTip: DRAWN_TIP,
  leftTurn: 0,
  rightAlong: 0,
  rightUp: 0,
  rightAhead: 0,
  rightTip: 0,
  rightTurn: 0,
  hipsAlong: 0,
  hipsUp: 0,
  hipsAhead: 0,
  lean: 0,
  bow: 0,
  twist: 0,
  turn: 0,
  nod: 0,
  tilt: 0,
  stretch: 0,
  brow: 0,
  gape: 0,
  lids: 0,
  spin: 0,
  swing: 0,
  fly: 0,
};

/** Herself with both soles on the floor. */
export const STOOD: Bearing = { ...DRAWN_POSE, leftTip: 0, leftUp: DRAWN_HIGH };

export const poseBetween = mixing(POSE, lerp);

/** `pose` with all of `more` added to it, each to its own. */
export function posed(
  pose: Bearing,
  ...more: ReadonlyArray<Partial<Bearing>>
): Bearing {
  const mine: Record<(typeof POSE)[number], number> = { ...pose };
  for (const by of more) {
    for (const part of POSE) mine[part] += by[part] ?? 0;
  }
  return mine;
}

/** How far each end of a trainer is from under the ankle. */
const TOE_REACH = 200;
const HEEL_REACH = 62;

/** What `side`'s trainer does with its toe `high` up by radians, its heel on the floor. */
export const toeUp = (side: Side, high: number): Partial<Bearing> => ({
  [`${side}Tip`]: -high,
  [`${side}Up`]: HEEL_REACH * Math.sin(Math.max(0, high)),
});

/** What `side`'s trainer does with its heel `high` up by radians, on its toe. */
export const heelUp = (side: Side, high: number): Partial<Bearing> => ({
  [`${side}Tip`]: high,
  [`${side}Up`]: TOE_REACH * Math.sin(Math.max(0, high)),
});

/** `moving` about `pivot` and then off by `by`. */
const aboutAt =
  (pivot: Vec3, moving: Moving, by: Vec3): Moving =>
  (point) =>
    plus(plus(pivot, moving(minus(point, pivot))), by);

const ACROSS: Vec3 = [1, 0, 0];
const DOWN: Vec3 = [0, 1, 0];
const OUT: Vec3 = [0, 0, 1];

/** How far off its place `side`'s ankle is. */
export const footOff = (pose: Bearing, side: Side): Vec3 => [
  pose[`${side}Along`],
  -pose[`${side}Up`],
  pose[`${side}Ahead`],
];

/** What `side`'s trainer does, all of it. */
export function footMoving(pose: Bearing, side: Side): Moving {
  const isLeft = side === 'left';
  const tip = pose[`${side}Tip`] - (isLeft ? DRAWN_TIP : 0);
  const turn = pose[`${side}Turn`];
  return aboutAt(
    ANKLES[side],
    turned(about(OUT, isLeft ? -tip : tip), about(DOWN, isLeft ? turn : -turn)),
    footOff(pose, side),
  );
}

/** What the arch she has for a body does. */
export const hipsMoving = (pose: Bearing): Moving =>
  aboutAt(
    [550, 1060, 0],
    turned(
      about(OUT, pose.lean),
      about(ACROSS, -pose.bow),
      about(DOWN, pose.twist),
    ),
    [pose.hipsAlong, -pose.hipsUp, pose.hipsAhead],
  );

/** What her head does on the neck. */
export function headMoving(pose: Bearing): Moving {
  const hips = hipsMoving(pose);
  const head = aboutAt(
    [514, 975, 0],
    turned(
      about(OUT, pose.tilt),
      about(ACROSS, -pose.nod),
      about(DOWN, pose.turn),
    ),
    [0, -pose.stretch, 0],
  );
  return (point) => hips(head(point));
}

/** A point of the floor, and the way she faces there. */
export type Footing = Readonly<Record<'u' | 'v' | 'yaw', number>>;

/** Of which of her feet. */
export type WithFoot = { foot: Side };

/** Somebody at a `mark`. */
export type OnMark = { mark: Footing };

/** Where she is as she stands at `mark`, the middle of her feet over it, a pixel of her `pixel` room sides. */
export function standing(
  { u, v, yaw }: Footing,
  pixel = HER_PIXEL,
  up = 0,
): Putting {
  const turn = heading(yaw);
  const [x, y, out] = [
    turn([0, 0, -pixel]),
    turn([0, -pixel, 0]),
    turn([pixel, 0, 0]),
  ];
  return ([across, down, ahead]) => {
    const [a, b] = [across - MIDDLE, down - SOLES_AT];
    return [
      u + a * x[0] + b * y[0] + ahead * out[0],
      up + a * x[1] + b * y[1] + ahead * out[1],
      v + a * x[2] + b * y[2] + ahead * out[2],
    ];
  };
}
