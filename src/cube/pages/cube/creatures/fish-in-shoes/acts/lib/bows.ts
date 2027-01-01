import { clamp01, lerp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

import type { Standing } from '../../../roam';
import {
  type Foot,
  type Gesture,
  gestured,
  type Leg,
  type Tied,
} from '../../figure';
import { type Being, type Pulled, soleAt } from './being';

/** Seconds it takes to pull a bow open with its mouth, and as many to tie one. */
export const AT_BOW = 5;

/** A bow being undone: how far it is bent down to that, how far the lace is drawn out to its mouth, and how far the bow is tied. */
type Undoing = Pulled & Tied & { bends: number };

/** A bow as it is pulled open, `t` seconds into that; a bow being tied is the same, backwards. */
function undoing(t: number): Undoing {
  return {
    bends:
      smoothstep(0, 1.6, t) *
      (1 - 0.42 * smoothstep(2.2, 3.7, t)) *
      (1 - smoothstep(4, AT_BOW, t)),
    pulls: smoothstep(1.5, 2, t) * (1 - smoothstep(3.7, 4.3, t)),
    tied: 1 - smoothstep(2.3, 3.7, t),
  };
}

/** How far ahead of its hips a foot is put for its mouth to get at the bow on it, in the sheet's units. */
export const PUT_AHEAD = 92;

/** Nose down over the bow of either shoe. */
const BENT: Record<Leg, Gesture> = {
  front: {
    hips: [44, 8, -6],
    lean: [0.98, 0, 0],
    spine: [0.05, 0, 0.16],
    eyes: [0.85, 0.5, -0.9],
  },
  back: {
    hips: [44, 8, 22],
    lean: [0.98, 0.1, 0.16],
    spine: [0.2, 0, 0.16],
    eyes: [0.85, 0.5, -0.9],
  },
};

/** When either bow is pulled open, and when it is tied again, in seconds of whatever it is undone for. */
export type Unlaced = Record<'opens' | 'ties', number>;

/** `being` at the bow on its `leg`, which is open between the one and the other. */
export function atBow(
  being: Being,
  leg: Leg,
  { opens, ties }: Unlaced,
  t: number,
): Being {
  const isTying = t >= ties;
  const { bends, pulls, tied } = isTying
    ? undoing(AT_BOW - clamp01((t - ties) / AT_BOW) * AT_BOW)
    : undoing(Math.max(0, t - opens));
  const tugs = pulls * (isTying ? 1 : 0.5) * Math.sin(9 * t);
  const stance = gestured(being.holds, [bends, BENT[leg]]);
  const [ahead, right, twist] = stance.lean;
  return {
    ...being,
    holds: { ...stance, lean: [ahead, right + 0.05 * tugs, twist] },
    knees: lerp(being.knees, 30, bends),
    shoes: { ...being.shoes, [leg]: { ...being.shoes[leg], tied, pulls } },
  };
}

/** The way of a foot from one place to another by `t`, over whatever is between: each place, in the sheet's units from where the foot stands, by when it is there. */
type Path = ReadonlyArray<readonly [by: number, off: Vec3, hangs?: number]>;

/** The foot of `leg` where `path` has it at second `t`. */
export function footOn(at: Standing, leg: Leg, path: Path, t: number): Foot {
  const [first] = path;
  if (first === undefined) return soleAt(at, leg);
  let [from, to] = [first, first];
  for (const place of path) {
    [from, to] = [to, place];
    if (place[0] >= t) break;
  }
  const [since, a, hung = 0] = from;
  const [by, b, hangs = 0] = to;
  const share = by > since ? smooth(clamp01((t - since) / (by - since))) : 1;
  const off: Vec3 = [
    lerp(a[0], b[0], share),
    lerp(a[1], b[1], share),
    lerp(a[2], b[2], share),
  ];
  return { ...soleAt(at, leg, off), hangs: lerp(hung, hangs, share) };
}
