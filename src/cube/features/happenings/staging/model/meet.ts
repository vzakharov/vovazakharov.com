import { dot3 } from '@/gpu/shared/view';

import type { Altered } from '@/cube/entities/ledger';
import {
  blended,
  type InRoom,
  minus,
  plus,
  type Quad,
  roomKey,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { mannequin, mannequinFeet, type OnStand, onStand } from './figures';
import { lightableIn, mannequinIn } from './schedule';
import type { Staged } from './staging';

/**
 * How high on a mannequin a hand is put, in room sides: right under its neck,
 * where whoever looks it in the face sees the hand.
 */
const CHEST = 0.27;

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

/** A room at an instant, `epochNow` seconds since the epoch. */
type StagedAt = Staged & { epochNow: number };

/** What a mannequin is asked for by: its room, the instant, and what is known of both. */
type Standing = StagedAt & { mannequins: Altered['mannequins'] };

/** How the mannequin of `beat` stands in its room while it is there for good; null until that is known. */
export function standingOf(
  { setting, epochNow, portalNear }: StagedAt,
  beat: number,
): OnStand | null {
  const { room } = setting;
  const kept = new Map([[roomKey(room), beat]]);
  const plan = mannequinIn(setting, room.n, epochNow, kept);
  if (plan === null) return null;
  const { chance, sinceEpoch } = plan;
  return onStand({ setting, portalNear, chance, age: epochNow - sinceEpoch });
}

/**
 * Where a hand put out from over `u` and `v` on the same room's floor first
 * meets the mannequin standing there, at its chest: on its near side, however
 * it has turned and leant. Null where none stands that a match may light.
 */
export function mannequinMet(
  { setting, epochNow, portalNear, mannequins }: Standing,
  { u, v }: InRoom,
): Vec3 | null {
  const { n } = setting.room;
  const plan = lightableIn(setting, n, epochNow, mannequins);
  if (plan === null) return null;
  const age = epochNow - plan.sinceEpoch;
  const { quads } = mannequin({ ...plan, setting, n, age, portalNear });
  if (quads.length === 0) return null;
  const [x, , z] = mannequinFeet(setting, plan.chance);
  const [from, middle]: [Vec3, Vec3] = [
    [u, CHEST, v],
    [x, CHEST, z],
  ];
  const shares = quads.flatMap((quad) => entered(quad, from, middle) ?? []);
  // A body standing in the mannequin has no near side to meet.
  const share = Math.min(1, ...shares);
  return blended(from, middle, share);
}
