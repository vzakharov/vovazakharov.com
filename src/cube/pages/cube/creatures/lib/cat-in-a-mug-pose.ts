import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

/**
 * How the cat and its mug hold themselves, every place in the drawing's own
 * pixels, x forward out of the picture, y up from the soles and z to their
 * right, which is the picture's left. Whatever changes is three numbers.
 */
export type Stance = {
  /** The mug bowed forward, rocked to its right and twisted, in radians. */
  lean: Vec3;
  /** The mug raised on its legs, sat down (0 to 1), and its legs set apart. */
  stance: Vec3;
  /** How far the cat's head is from where it is drawn. */
  head: Vec3;
  /** The head bowed, turned to the right and rocked to the right, in radians. */
  nod: Vec3;
  /** The small ear and the big, from -1 laid back by way of 0 as drawn to 1 pricked, and how far the big one is pulled out. */
  ears: Vec3;
  /** How open the eyes are, and where they look: to the right, and up. */
  eyes: Vec3;
  /** The mug's arm, its handle: its `lower` and `upper` corner, its hand, and the way the thumb points. */
  lower: Vec3;
  upper: Vec3;
  hand: Vec3;
  thumb: Vec3;
  /** The cat's arm: its bend, and its paw. */
  bend: Vec3;
  paw: Vec3;
  /** How big its fur stands (1 as drawn), how thin the mug holds its breath (1 not at all), and what the mug's hand keeps to: 0 nothing, 1 the cat's head, 2 the very tip of its big ear. */
  puff: Vec3;
};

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

/** From `a` to `b` by `share`. */
export const mixedBy = (a: Vec3, b: Vec3, share: number): Vec3 => [
  lerp(a[0], b[0], share),
  lerp(a[1], b[1], share),
  lerp(a[2], b[2], share),
];

/** `pose` with each of `gestures` laid over it in turn, by its share: 0 not at all, 1 wholly. */
export function gestured(
  pose: Stance,
  ...gestures: ReadonlyArray<readonly [share: number, gesture: Gesture]>
): Stance {
  let now = pose;
  for (const [share, gesture] of gestures) {
    if (share <= 0) continue;
    const over = { ...now, ...gesture };
    now = {
      lean: mixedBy(now.lean, over.lean, share),
      stance: mixedBy(now.stance, over.stance, share),
      head: mixedBy(now.head, over.head, share),
      nod: mixedBy(now.nod, over.nod, share),
      ears: mixedBy(now.ears, over.ears, share),
      eyes: mixedBy(now.eyes, over.eyes, share),
      lower: mixedBy(now.lower, over.lower, share),
      upper: mixedBy(now.upper, over.upper, share),
      hand: mixedBy(now.hand, over.hand, share),
      thumb: mixedBy(now.thumb, over.thumb, share),
      bend: mixedBy(now.bend, over.bend, share),
      paw: mixedBy(now.paw, over.paw, share),
      puff: mixedBy(now.puff, over.puff, share),
    };
  }
  return now;
}

/** From 0 to 1 over `takes` seconds from `from` on, and back to 0 by `to`. */
export const during = (
  t: number,
  from: number,
  to: number,
  takes = 1.2,
): number =>
  smooth(clamp01((t - from) / takes)) * smooth(clamp01((to - t) / takes));

/** From 0 to 1 between `from` and `to`, eased. */
export const easing = (t: number, from: number, to: number): number =>
  smooth(clamp01((t - from) / (to - from)));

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
