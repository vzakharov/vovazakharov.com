import { clamp01, smooth } from '@/scene/shared/lib/ease';
import { mixing } from '@/scene/shared/lib/mixing';

import { blended, type Vec3 } from '@/cube/entities/world';

/** What there is of the fish to hold, three numbers each. */
const PARTS = [
  /** Its hips from where they are as it stands, in the sheet's units: ahead, up and to its right. */
  'hips',
  /** It nose down, rocked to its right and twisted to its right, in radians. */
  'lean',
  /** Its head turned to its right, its tail bent to its right, and its tail raised, in radians. */
  'spine',
  /** How far its tail swings as it swims, in radians; its fin, laid back along it from 0 to 1, and how far that is blown to its right. */
  'swims',
  /** How far its eyes are open, 1 as drawn, and where they look from there: ahead, and up, each -1 to 1. */
  'eyes',
  /** How glad its mouth is, from 0 as drawn, how far it is open, and how far its gills are. */
  'mouth',
] as const;

/** How the fish holds itself over its hips. */
export type Stance = Record<(typeof PARTS)[number], Vec3>;

const stanceBetween = mixing(PARTS, blended);

/** As it was drawn. */
export const STANCE_DRAWN: Stance = {
  hips: [0, 0, 0],
  lean: [0, 0, 0],
  spine: [0, 0, 0],
  swims: [0, 0, 0],
  eyes: [1, 0, 0],
  mouth: [0, 0, 0],
};

/** Whatever holds itself so. */
export type Posing = { holds: Stance };

/** Some of how it holds itself, to be laid over the rest. */
export type Gesture = Partial<Stance>;

/** `stance` with each of `gestures` laid over it in turn, by its share: 0 not at all, 1 wholly. */
export function gestured(
  stance: Stance,
  ...gestures: ReadonlyArray<readonly [share: number, gesture: Gesture]>
): Stance {
  let now = stance;
  for (const [share, gesture] of gestures) {
    if (share <= 0) continue;
    now = stanceBetween(now, { ...now, ...gesture }, share);
  }
  return now;
}

/** `stance` with more added to some of its parts. */
export function swayed(stance: Stance, more: Gesture): Stance {
  const sum = { ...stance };
  for (const part of PARTS) {
    const [a, b] = [stance[part], more[part]];
    if (b !== undefined) sum[part] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }
  return sum;
}

/** From 0 to 1 over `takes` seconds from `from` on, and back to 0 by `to`. */
export const upAndBack = (
  t: number,
  from: number,
  to: number,
  takes = 1.2,
): number =>
  smooth(clamp01((t - from) / takes)) * smooth(clamp01((to - t) / takes));
