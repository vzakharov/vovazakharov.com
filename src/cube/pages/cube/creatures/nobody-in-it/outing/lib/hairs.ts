import type { Ranged } from '@/kernel/shared/typings';

import { clamp01, lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { blended, minus, plus, type Vec3 } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';

import type { Left, Posture } from '../../acts';
import {
  BENT_HAIRS,
  type Hair,
  hairPlaced,
  partsOf,
  type Placing,
  STRAIGHT_HAIR,
} from '../../figure';

/** How long a hair stands before it hops after the rest of it, and how far behind it lands, in seconds. */
const HOPS_EVERY = 0.46;
const BEHIND = 0.47;
/** How much later than the last the next of them hops. */
const IN_TURN = 0.137;
/** How high it hops for each room side it goes, and at the most. */
const ARC = { per: 0.7, most: 0.03 };

/** How far behind the straight one is, which has no bend to hop with, and seconds it takes to catch up, which it does wherever the rest goes over a threshold. */
const STRAGGLES = 1.5;
const CATCHES_UP = 4;

/** What its hairs go by: how the whole of it is at any second of the night up to now, and which of them it has left behind. */
export type Followed = {
  lines: Creature['lines'];
  postureAt: (t: number) => Posture;
  /** From its coming into the room it is in to its going. */
  during: Ranged;
  left: readonly Left[];
};

const ORDER = Object.keys(BENT_HAIRS);

/** `placing` shoved `by` as much. */
const shoved =
  (placing: Placing, by: Vec3): Placing =>
  (point, along) =>
    plus(placing(point, along), by);

const between =
  (from: Placing, to: Placing, share: number): Placing =>
  (point, along) =>
    blended(from(point, along), to(point, along), share);

/** Where hair `name` is at `t` of whoever goes by `followed`, a little behind the rest of it, or a good deal. */
function following(
  { lines, postureAt, during: { from, to } }: Followed,
  name: string,
  t: number,
  own: Hair | null = null,
): Placing {
  const placed = (at: number): { place: Placing; stands: Vec3 } => {
    const { held, hairs } = postureAt(at);
    const { stands } = held;
    return { place: hairPlaced(lines, name, held, own ?? hairs(name)), stands };
  };
  if (name === STRAIGHT_HAIR) {
    const apart = smooth(clamp01(Math.min(t - from, to - t) / CATCHES_UP));
    return placed(t - lerp(BEHIND, STRAGGLES, apart)).place;
  }
  const beat = t / HOPS_EVERY - ORDER.indexOf(name) * IN_TURN;
  const since = beat - Math.floor(beat);
  const last = t - since * HOPS_EVERY - BEHIND;
  const [before, after] = [placed(last), placed(last + HOPS_EVERY)];
  const leapt = smooth(ramp(since, 0.25, 0.95));
  const far = Math.hypot(...minus(after.stands, before.stands));
  const up = Math.min(ARC.most, ARC.per * far) * 4 * leapt * (1 - leapt);
  return shoved(between(before.place, after.place, leapt), [0, up, 0]);
}

/** Seconds a hair takes to fall, and how far round it turns with that, to stand up on a floor: it was drawn lying. */
const FALLS_IN = 0.6;
export const STANDS_UP = -1.12;
const UNMOVED: Hair = { pushed: [0, 0, 0], twisted: 0, folded: 0 };

/** Where a hair it has `left` behind is meanwhile, and on its way after it. */
function lagging(
  followed: Followed,
  { hair, from: since, to: until, rejoinsIn: takes, by }: Left,
  t: number,
): Placing {
  const comes = ramp(t, until, until + takes);
  const to = following(followed, hair, t);
  if (by === null) {
    return between(following(followed, hair, since), to, comes ** 2);
  }
  const fallen = ramp(t, since, since + FALLS_IN) ** 2;
  // On the floor it goes the way the rest went, and up to where it belongs at the end of that.
  const way = lerp(since, by, smooth(clamp01(comes / 0.8)));
  const own = { ...UNMOVED, twisted: STANDS_UP * fallen };
  const stands = following(followed, hair, way, own);
  const foot = partsOf(followed.lines).hairs.get(hair)?.grows ?? [0, 0, 0];
  const low: Vec3 = [0, -stands(foot, 0)[1] * fallen, 0];
  return between(shoved(stands, low), to, smooth(ramp(comes, 0.5, 1)));
}

/** Where a hair of it is at `t`. */
export function hairAt(followed: Followed, name: string, t: number): Placing {
  const left = followed.left.find(
    ({ hair, from: since, to: until, rejoinsIn: takes }) =>
      hair === name && t >= since && t < until + takes,
  );
  return left === undefined
    ? following(followed, name, t)
    : lagging(followed, left, t);
}
