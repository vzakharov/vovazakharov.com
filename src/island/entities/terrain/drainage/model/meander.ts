import { smoothstep } from '@/scene/shared/lib/ease';

import { R } from '@/island/shared/globe';

import { valueNoise3 } from '../../height';

/**
 * A river meanders off its course by noise over `MEANDER_WAVES` (metres,
 * longest first), each wave swinging it up to `MEANDER` of its length aside.
 * A river takes the bends of its own width: a wave fades in between
 * `MEANDER_FROM` river widths and out between `MEANDER_TO`, so the stations'
 * chords, hundreds of metres long, carry a winding channel.
 */
const MEANDER = 0.2;
const MEANDER_WAVES = [2400, 1100, 500, 230, 105, 48] as const;
const MEANDER_FROM = [5, 8] as const;
const MEANDER_TO = [12, 20] as const;
/** The noise layer rivers meander by: any constant, the same in every world. */
const MEANDER_SALT = 0x3e_a9_d1;
/**
 * A valley winds with its channel out to this many times the farthest its
 * water reaches, and keeps its course's line beyond.
 */
const MEANDER_HOLDS = 3;

/** How much of wave `wave` a river `width` metres wide meanders by, 0 to 1. */
const shareOf = (wave: number, width: number) =>
  smoothstep(MEANDER_FROM[0] * width, MEANDER_FROM[1] * width, wave) *
  (1 - smoothstep(MEANDER_TO[0] * width, MEANDER_TO[1] * width, wave));

/** The farthest a river `width` metres wide swings off its course, metres. */
export const meanderMost = (width: number): number =>
  MEANDER_WAVES.reduce(
    (most, wave) => most + MEANDER * wave * shareOf(wave, width),
    0,
  );

/** How far a river `width` wide swings aside at `(x, y, z)` on its course, metres. */
function swingAt(x: number, y: number, z: number, width: number): number {
  let swing = 0;
  for (const [k, wave] of MEANDER_WAVES.entries()) {
    const share = shareOf(wave, width);
    if (share <= 0) continue;
    const at = R / wave;
    swing +=
      MEANDER *
      wave *
      share *
      valueNoise3(MEANDER_SALT + k, x * at, y * at, z * at);
  }
  return swing;
}

/**
 * How far a point lies from a meandering river's middle, metres: `distance`
 * from its course, whose nearest point is `nearest` (on the unit sphere) and
 * whose way there is `way`, the point lying `off` from `nearest` — the
 * channel swung aside by `swingAt` there, the swing fading out from `flood`,
 * the farthest its water reaches, to `MEANDER_HOLDS` of it. Continuous along
 * the course and across it.
 */
export function meandered(
  nearest: readonly [number, number, number],
  way: readonly [number, number, number],
  off: readonly [number, number, number],
  distance: number,
  width: number,
  flood: number,
): number {
  const holds = MEANDER_HOLDS * flood;
  if (distance >= holds) return distance;
  const [cx, cy, cz] = nearest;
  const [sx, sy, sz] = way;
  // Across the course: the nearest point's up crossed with the way along.
  const nx = cy * sz - cz * sy;
  const ny = cz * sx - cx * sz;
  const nz = cx * sy - cy * sx;
  const size = Math.hypot(nx, ny, nz);
  if (size === 0) return distance;
  const across = (R * (off[0] * nx + off[1] * ny + off[2] * nz)) / size;
  const swing =
    swingAt(cx, cy, cz, width) * (1 - smoothstep(flood, holds, distance));
  return Math.sqrt(
    Math.max(0, distance * distance - across * across) + (across - swing) ** 2,
  );
}
