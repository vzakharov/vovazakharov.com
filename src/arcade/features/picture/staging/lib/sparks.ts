import type { Timed, WithInk, WithText } from '@/kernel/shared/typings';

import type { Reach } from '@/scene/shared/lib/plane';

import type { Design, Happening, KindId } from '@/arcade/entities/game';

import { speckle, type Spot, TURN } from '../../canvas';
import { INK, inkOf, SLOT } from '../../colour';
import type { Kit } from '../../kit';
import type { Mark } from '../../scene';
import type { Patch } from '../model/sight';

/** A bit of something flying, in cells. */
export type Spark = Patch & WithInk;

/** A place in cells, and how many of them over it something is written. */
export type Written = Spot & { up: number };

/** A few letters over where something happened, or over somebody. */
export type Pop = Written & WithText & WithInk;

/** How what happens is seen: how many bits, for how long, how far, how large each, and whether they come in rather than go out. */
type Burst = Reach &
  Timed & {
    bits: number;
    large: number;
    gathers?: boolean;
  };

const BURSTS: Partial<Record<Happening, Burst>> = {
  end: { bits: 12, seconds: 0.45, reach: 1.7, large: 0.22 },
  die: { bits: 34, seconds: 0.95, reach: 5, large: 0.3 },
  turn: { bits: 8, seconds: 0.35, reach: 1.1, large: 0.16 },
  bring: { bits: 8, seconds: 0.3, reach: 1.2, gathers: true, large: 0.14 },
  tally: { bits: 10, seconds: 0.5, reach: 1.6, large: 0.18 },
  fill: { bits: 8, seconds: 0.4, reach: 1.2, gathers: true, large: 0.16 },
  fling: { bits: 5, seconds: 0.22, reach: 0.8, large: 0.14 },
  bounce: { bits: 4, seconds: 0.18, reach: 0.6, large: 0.12 },
  warp: { bits: 14, seconds: 0.45, reach: 1.8, gathers: true, large: 0.14 },
  dig: { bits: 5, seconds: 0.3, reach: 0.8, large: 0.16 },
  stun: { bits: 6, seconds: 0.35, reach: 0.9, large: 0.14 },
  scare: { bits: 26, seconds: 0.7, reach: 6, large: 0.16 },
  flip: { bits: 16, seconds: 0.45, reach: 3, large: 0.14 },
  jump: { bits: 4, seconds: 0.22, reach: 0.6, large: 0.12 },
};

/** All that flies about `marks`, by nothing but how long ago each was. */
export function sparksOf({ palette }: Kit, marks: readonly Mark[]): Spark[] {
  return marks.flatMap(({ what, kind, x, y, ago }): Spark[] => {
    const burst = BURSTS[what];
    if (burst === undefined || ago >= burst.seconds) return [];
    const { bits, seconds, reach, gathers = false, large } = burst;
    const share = ago / seconds;
    // Fast at first and slower and slower, as in thick air.
    const gone = gathers ? 1 - share : 1 - (1 - share) ** 2;
    const seed = Math.floor(x * 31 + y * 17);
    const row = palette.rowOf(kind);
    return Array.from({ length: bits }, (_, n): Spark => {
      const angle = ((n + speckle(n, 1, seed) * 0.7) / bits) * TURN;
      const off = reach * gone * (0.45 + 0.55 * speckle(n, 2, seed));
      const slot = [SLOT.light, SLOT.main, SLOT.second][n % 3] ?? SLOT.main;
      return {
        x: x + Math.cos(angle) * off,
        y: y + Math.sin(angle) * off,
        ink: share < 0.2 ? INK.white : inkOf(row, slot),
        across: large * (1 - share * 0.7),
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
        y,
        up: 0.5 + ago * 1.2,
        text: String(points),
        ink: Math.floor(ago * 12) % 2 === 0 ? INK.text : INK.accent,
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
