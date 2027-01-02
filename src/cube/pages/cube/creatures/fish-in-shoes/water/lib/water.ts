import { lerp, ramp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  blended,
  plus,
  type Quad,
  type Room,
  UP,
  type Vec3,
} from '@/cube/entities/world';
import { bar } from '@/cube/features/happenings';

import type { Standing } from '../../../roam';
import { film, flung, WATER_FALLS } from '../../../wet';
import { from, type Pool, SPILLS } from '../../acts';
import { FISH_PER_UNIT } from '../../figure';
import { WATER_PAINT } from './paint';

const shapes = rollWith(
  roll.over(
    roll.key({ drop: roll.int }),
    roll.struct({
      way: roll.uniform(-1, 1),
      out: roll.uniform(0.05, 0.22),
      up: roll.uniform(0.08, 0.3),
      after: roll.uniform(0, 1),
      size: roll.uniform(0.0022, 0.0052),
      edge: roll.uniform(0.8, 1.12),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/fish-in-shoes/drop/${path}`),
);
const DROPS = Array.from({ length: 26 }, (_, drop) => shapes.at({ drop }));
const EDGE = DROPS.slice(0, 12).map(({ edge }) => edge);

/** How high off a floor what is spilt on that is, in room sides. */
const LIES = 0.0015;

/** The water on the floor about one who stands at `at`. */
export const pooled = (
  room: Room,
  at: Standing,
  { ahead, right, wide }: Pool,
): Quad[] => {
  const half = wide * FISH_PER_UNIT;
  const middle = from(at, [ahead, 0, right]);
  return film(
    room,
    (across, down) => plus(middle, [across, LIES, down]),
    [half, half],
    WATER_PAINT,
    EDGE,
  );
};

type SloppedParams = Record<'share' | 'lasts' | 'yaw' | 'veers', number>;

/** Water slopped out of something at `at`, `t` seconds since: how much of all there is that, over how many seconds, and how wide a way it goes about `yaw`, in radians to either side. */
export const slopped = (
  room: Room,
  at: Vec3,
  t: number,
  { share, lasts, yaw, veers }: SloppedParams,
): Quad[] =>
  t < 0 || t > lasts + 1
    ? []
    : DROPS.slice(0, Math.round(share * DROPS.length)).flatMap(
        ({ way, after, ...drop }) =>
          flung(
            room,
            at,
            { ...drop, way: yaw + veers * way },
            t - lasts * after,
            WATER_PAINT,
          ),
      );

/** Into how many pieces what it spits is bent. */
const BENDS = 6;

/** What it has drunk up off the floor let out of its mouth into its shoe, `t` seconds into a spill. */
export function spat(room: Room, mouth: Vec3, shoe: Vec3, t: number): Quad[] {
  const { spits, spat: done } = SPILLS;
  const flow = ramp(t, spits, spits + 0.25) * (1 - ramp(t, done - 0.3, done));
  if (flow < 0.03) return [];
  const thick = 0.0042 * flow;
  const falls = Math.sqrt(
    (2 * Math.max(0.001, mouth[1] - shoe[1])) / WATER_FALLS,
  );
  const points = Array.from({ length: BENDS + 1 }, (_, nth): Vec3 => {
    const share = nth / BENDS;
    const s = share * falls;
    const [u, , v] = blended(mouth, shoe, share);
    return [u, mouth[1] - (WATER_FALLS / 2) * s * s, v];
  });
  return points.slice(1).flatMap((to, nth) => {
    const before = points[nth];
    const thins = lerp(1, 0.7, nth / BENDS);
    return before === undefined
      ? []
      : bar(
          room,
          [before, to],
          [thick * thins, thick * thins],
          UP,
          WATER_PAINT,
        );
  });
}
