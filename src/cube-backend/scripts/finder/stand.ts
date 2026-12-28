import { clamp } from '@/scene/shared/lib/ease';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Furnishing } from '@/cube/shared/lib/thing';
import { shortTurn } from '@/cube/shared/lib/turn';
import type {
  Find,
  InRoom,
  Quad,
  Setting,
  Standing,
} from '@/cube/entities/world';
import { furnish } from '@/cube/features/decor';

/** Room sides from the find at which one may stand, the first of them best. */
const AWAY = [0.18, 0.15] as const;
/** Radians off the line from the mannequin through the find, the straightest first. */
const OFF = [
  0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4, 3.1,
] as const;

/** Room sides between a find and a mannequin at the least: a hand must tell them apart. */
const APART = 0.18;
/** Room sides kept between a body and what it could walk into. */
const CLEAR = BODY_RADIUS + 0.01;
/** Room sides kept off the walls. */
const OFF_WALLS = 0.1;
/** Radians off the find at which the mannequin is still in view past it. */
const IN_VIEW = 1.2;
/** Radians the gaze leans from the find to the mannequin at the most, so the hand still takes the find. */
const LEANS = 0.4;
/** Heights a body meets a thing between, in room sides: over a rug, under a lamp. */
const MET = { from: 0.03, to: 0.34 } as const;
/** Radians under the horizon the gaze rests at the most: lower, and the mannequin's head is out of it. */
const LOWEST = 0.55;

/** The least and the most of `quads` along `axis`. */
function extent(quads: readonly Quad[], axis: 0 | 1 | 2): [number, number] {
  const all = quads.flatMap(({ corners }) => corners.map((at) => at[axis]));
  return [Math.min(...all), Math.max(...all)];
}

/** Whether a body at `spot` has room to stand among `solid`, off the walls. */
function isClear(solid: readonly Quad[], { u, v }: InRoom): boolean {
  if (Math.min(u, v) < OFF_WALLS || Math.max(u, v) > 1 - OFF_WALLS) {
    return false;
  }
  return solid.every((quad) => {
    const [[west, east], [north, south]] = [
      extent([quad], 0),
      extent([quad], 2),
    ];
    return (
      u < west - CLEAR ||
      u > east + CLEAR ||
      v < north - CLEAR ||
      v > south + CLEAR
    );
  });
}

/**
 * Where to stand in `setting`'s room, one with no hole, and which way to look,
 * to have `find` before the eye and the mannequin at `feet` past it; null where
 * nothing leaves room for that.
 */
export function standBefore(
  setting: Setting,
  decor: readonly Furnishing[],
  find: Find,
  feet: InRoom,
): Standing | null {
  const [u, y, v] = find.at;
  if (Math.hypot(feet.u - u, feet.v - v) < APART) return null;
  const solid = furnish(setting, decor).filter((quad) => {
    const [low, high] = extent([quad], 1);
    return high > MET.from && low < MET.to;
  });
  const straight = Math.atan2(v - feet.v, u - feet.u);
  for (const away of AWAY) {
    for (const off of OFF) {
      const spot = {
        u: u + away * Math.cos(straight + off),
        v: v + away * Math.sin(straight + off),
      };
      if (!isClear(solid, spot)) continue;
      const toFind = Math.atan2(v - spot.v, u - spot.u);
      const past = Math.atan2(feet.v - spot.v, feet.u - spot.u);
      const lean = shortTurn(past - toFind);
      if (Math.abs(lean) > IN_VIEW) continue;
      return {
        ...setting.room,
        ...spot,
        yaw: toFind + clamp(lean, -LEANS, LEANS),
        elevation: -Math.min(LOWEST, Math.atan2(EYE_HEIGHT - y, away)),
      };
    }
  }
  return null;
}
