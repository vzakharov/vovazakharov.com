import { clamp01, smooth } from '@/scene/shared/lib/ease';
import { mixing } from '@/scene/shared/lib/mixing';

import { blended, type Vec3 } from '@/cube/entities/world';

/** What there is of the cat and its mug to hold, three numbers each. */
const PARTS = [
  /** The mug bowed forward, rocked to its right and twisted, in radians. */
  'lean',
  /** The mug raised on its legs, sat down (0 to 1), and its legs set apart. */
  'stance',
  /** How far the cat's head is from where it is drawn. */
  'head',
  /** The head bowed, turned to the right and rocked to the right, in radians. */
  'nod',
  /** The small ear and the big, from -1 laid back by way of 0 as drawn to 1 pricked, and how far the big one is pulled out. */
  'ears',
  /** How open the eyes are, and where they look: to the right, and up. */
  'eyes',
  /** The mug's arm, its handle: its `lower` and `upper` corner, its hand, and the way the thumb points. */
  'lower',
  'upper',
  'hand',
  'thumb',
  /** The cat's arm: its bend, and its paw. */
  'bend',
  'paw',
  /** How big its fur stands (1 as drawn), how thin the mug holds its breath (1 not at all), and what the mug's hand keeps to: 0 nothing, 1 the cat's head, 2 the very tip of its big ear. */
  'puff',
] as const;

/**
 * How the cat and its mug hold themselves, every place in the drawing's own
 * pixels, x forward out of the picture, y up from the soles and z to their
 * right, which is the picture's left.
 */
export type Stance = Record<(typeof PARTS)[number], Vec3>;

const stanceBetween = mixing(PARTS, blended);

/** As they are drawn, the mug's hand to the cat's big ear and the cat's paw on the mug's belly. */
export const AS_DRAWN: Stance = {
  lean: [0, 0, 0],
  stance: [0, 0, 0],
  head: [0, 0, 0],
  nod: [0, 0, 0],
  ears: [0, 0, 0],
  eyes: [1, 0, 0],
  lower: [0, 672, -485],
  upper: [0, 998, -483],
  hand: [0, 998, -295],
  thumb: [0, -1, 0],
  bend: [250, 555, 170],
  paw: [298, 470, 35],
  puff: [1, 1, 1],
};

/** Some of a pose, to be laid over another. */
export type Gesture = Partial<Stance>;

/** `pose` with each of `gestures` laid over it in turn, by its share: 0 not at all, 1 wholly. */
export function gestured(
  pose: Stance,
  ...gestures: ReadonlyArray<readonly [share: number, gesture: Gesture]>
): Stance {
  let now = pose;
  for (const [share, gesture] of gestures) {
    if (share <= 0) continue;
    now = stanceBetween(now, { ...now, ...gesture }, share);
  }
  return now;
}

/** From 0 to 1 over `takes` seconds from `from` on, and back to 0 by `to`. */
export const amid = (
  t: number,
  from: number,
  to: number,
  takes = 1.2,
): number =>
  smooth(clamp01((t - from) / takes)) * smooth(clamp01((to - t) / takes));

/** The paw over the mug's rim, holding on. */
export const HOLDING_ON: Gesture = {
  bend: [190, 760, 330],
  paw: [235, 875, 150],
};

/** The paw put up as high as it goes: out of the way, or in a stretch. */
export const PAW_UP: Gesture = { bend: [10, 900, 350], paw: [20, 1200, 270] };

/** The mug's arm folded in, its hand to the ear still: as near to a basin as it goes without its elbow in it. */
export const TUCKED: Gesture = {
  lower: [0, 672, -345],
  upper: [0, 998, -348],
  hand: [0, 998, -275],
};

/** The mug's arm bent down to its own side: a handle, and nothing but. */
export const HANDLE_DOWN: Gesture = {
  lower: [0, 672, -470],
  upper: [0, 390, -455],
  hand: [0, 390, -330],
  puff: [1, 1, 0],
};
