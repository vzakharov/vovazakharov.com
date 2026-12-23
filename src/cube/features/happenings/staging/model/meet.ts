import { dot3 } from '@/gpu/shared/view';

import {
  type Altered,
  type InRoom,
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { mannequin, mannequinFeet } from './figures';
import { mannequinIn } from './schedule';
import type { Staged } from './staging';

/** How high on a mannequin a hand is put, in room sides. */
const CHEST = 0.235;

/**
 * The share of the way from `from` to `to` at which it goes in through
 * `quad`, null where it does not.
 */
function entered({ corners, normal }: Quad, from: Vec3, to: Vec3) {
  const [corner, along, , across] = corners;
  const way = minus(to, from);
  const facing = dot3(way, normal);
  if (facing >= 0) return null;
  const share = dot3(minus(corner, from), normal) / facing;
  if (share < 0 || share > 1) return null;
  const at = minus(plus(from, times(way, share)), corner);
  const isWithin = [minus(along, corner), minus(across, corner)].every(
    (edge) => {
      const part = dot3(at, edge) / dot3(edge, edge);
      return part >= 0 && part <= 1;
    },
  );
  return isWithin ? share : null;
}

/** What a mannequin is asked for by: its room, the instant, and what is known of both. */
type Standing = Staged & {
  /** Seconds since the epoch. */
  epochNow: number;
  mannequins: Altered['mannequins'];
};

/**
 * Where a hand put out from over `u` and `v` on the same room's floor first
 * meets the mannequin standing there, at its chest: on its near side, however
 * it has turned and leant. Null where none stands.
 */
export function mannequinMet(
  { setting, epochNow, portalNear, mannequins }: Standing,
  { u, v }: InRoom,
): Vec3 | null {
  const { n } = setting.room;
  const plan = mannequinIn(setting, n, epochNow, mannequins);
  if (plan === null) return null;
  const age = epochNow - plan.sinceEpoch;
  const { quads } = mannequin({ ...plan, setting, n, age, portalNear });
  if (quads.length === 0) return null;
  const [x, , z] = mannequinFeet(plan.chance);
  const [from, middle]: [Vec3, Vec3] = [
    [u, CHEST, v],
    [x, CHEST, z],
  ];
  const shares = quads.flatMap((quad) => entered(quad, from, middle) ?? []);
  // A body standing in the mannequin has no near side to meet.
  const share = Math.min(1, ...shares);
  return plus(from, times(minus(middle, from), share));
}
