import type { Design, Happening, KindId } from '@/arcade/entities/game';

import { speckle, type Spot } from '../../canvas';
import { INK, inkOf, SLOT } from '../../colour';
import type { Kit } from '../../kit';
import type { Mark } from '../../scene';

/** A bit of something flying, in cells; `size` a share of a cell. */
export type Spark = Spot & { ink: number; size: number };

/** A few letters rising from where something happened. */
export type Pop = Spot & { text: string; ink: number };

/** How what happens is seen: how many bits, for how long, how far, and whether they come in or go out. */
type Burst = {
  count: number;
  lasts: number;
  far: number;
  gathers?: boolean;
  size?: number;
};

const BURSTS: Partial<Record<Happening, Burst>> = {
  end: { count: 12, lasts: 0.45, far: 1.7, size: 0.22 },
  die: { count: 34, lasts: 0.95, far: 5, size: 0.3 },
  turn: { count: 8, lasts: 0.35, far: 1.1, size: 0.16 },
  bring: { count: 8, lasts: 0.3, far: 1.2, gathers: true, size: 0.14 },
  tally: { count: 10, lasts: 0.5, far: 1.6, size: 0.18 },
  fill: { count: 8, lasts: 0.4, far: 1.2, gathers: true, size: 0.16 },
  fling: { count: 5, lasts: 0.22, far: 0.8, size: 0.14 },
  bounce: { count: 4, lasts: 0.18, far: 0.6, size: 0.12 },
  warp: { count: 14, lasts: 0.45, far: 1.8, gathers: true, size: 0.14 },
  dig: { count: 5, lasts: 0.3, far: 0.8, size: 0.16 },
  stun: { count: 6, lasts: 0.35, far: 0.9, size: 0.14 },
  scare: { count: 26, lasts: 0.7, far: 6, size: 0.16 },
  flip: { count: 16, lasts: 0.45, far: 3, size: 0.14 },
  jump: { count: 4, lasts: 0.22, far: 0.6, size: 0.12 },
};

/** All that flies about `marks`, by nothing but how long ago each was. */
export function sparksOf({ palette }: Kit, marks: readonly Mark[]): Spark[] {
  return marks.flatMap(({ what, kind, x, y, ago }): Spark[] => {
    const burst = BURSTS[what];
    if (burst === undefined || ago >= burst.lasts) return [];
    const { count, lasts, far, gathers = false, size = 0.16 } = burst;
    const share = ago / lasts;
    // Fast at first and slower and slower, as in thick air.
    const gone = gathers ? 1 - share : 1 - (1 - share) ** 2;
    const seed = Math.floor(x * 31 + y * 17);
    const row = palette.rowOf(kind);
    return Array.from({ length: count }, (_, n): Spark => {
      const angle = ((n + speckle(n, 1, seed) * 0.7) / count) * 2 * Math.PI;
      const reach = far * gone * (0.45 + 0.55 * speckle(n, 2, seed));
      const slot = [SLOT.light, SLOT.main, SLOT.second][n % 3] ?? SLOT.main;
      return {
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach,
        ink: share < 0.2 ? INK.white : inkOf(row, slot),
        size: size * (1 - share * 0.7),
      };
    });
  });
}

const pointsOf = ({ rules }: Design, kind: KindId): number => {
  for (const { b, does } of rules) {
    if (b !== kind) continue;
    for (const effect of does) if (effect.do === 'score') return effect.points;
  }
  return 0;
};

/** How long a score rises. */
const RISES = 0.8;

export function popsOf({ design }: Kit, marks: readonly Mark[]): Pop[] {
  return marks.flatMap(({ what, kind, x, y, ago }): Pop[] => {
    if (what !== 'score' || ago >= RISES) return [];
    const points = pointsOf(design, kind);
    // A crumb's one point would only be in the way.
    if (points < 5) return [];
    return [
      {
        x,
        y: y - 0.5 - ago * 1.2,
        text: String(points),
        ink: Math.floor(ago * 12) % 2 === 0 ? INK.white : INK.accent,
      },
    ];
  });
}

/** How far the whole picture is knocked aside just now, in shares of a cell. */
export function shakeOf(marks: readonly Mark[]): Spot {
  const hit = marks.findLast(
    ({ what, ago }) =>
      (what === 'die' && ago < 0.5) || (what === 'close' && ago < 0.2),
  );
  if (hit === undefined) return { x: 0, y: 0 };
  const power = hit.what === 'die' ? 0.55 * (1 - hit.ago * 2) : 0.18;
  const beat = Math.floor(hit.ago * 30);
  return {
    x: (speckle(beat, 1) * 2 - 1) * power,
    y: (speckle(beat, 2) * 2 - 1) * power,
  };
}
