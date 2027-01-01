import { clamp, clamp01 } from '@/scene/shared/lib/ease';
import type { Wide, WithAlong } from '@/scene/shared/lib/plane';

import {
  blended,
  dot,
  loft,
  minus,
  plus,
  type Quad,
  type Stuff,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import type { Flat } from './pens';
import type { Drafting, FromSheet, Moving, Spot } from './surface';

/** A ring round something round: its middle, and half its width and its depth. */
export type Loop = FromSheet & { aside: Vec3; deep: Vec3 };

/** A ring standing on the sheet at `[x, y]`, `deep` from its middle to its front, its middle `out` of the sheet. */
export const hoopAt = (
  [x, y]: Flat,
  wide: number,
  deep: number,
  out = 0,
): Loop => ({
  at: [x, y, out],
  aside: [wide, 0, 0],
  deep: [0, 0, deep],
  drawn: [x, y, out],
});

/** `loop` carried by `moving`. */
export function carried(loop: Loop, moving: Moving): Loop {
  const at = moving(loop.at);
  const way = (by: Vec3) => minus(moving(plus(loop.at, by)), at);
  return { ...loop, at, aside: way(loop.aside), deep: way(loop.deep) };
}

/** What lies `share` of the way from `a` to `b`. */
export const loopBetween = (a: Loop, b: Loop, share: number): Loop => ({
  at: blended(a.at, b.at, share),
  aside: blended(a.aside, b.aside, share),
  deep: blended(a.deep, b.deep, share),
  drawn: blended(a.drawn, b.drawn, share),
});

/** How far an end is rounded out, by how deep it is: flat, it would face neither way. */
const DOMED = 0.15;

/** `loop` drawn nearly shut a little farther from `next`, which closes what ends at it. */
const shut = (loop: Loop, next: Loop): Loop => ({
  ...loop,
  at: plus(
    loop.at,
    times(unit(minus(loop.at, next.at)), DOMED * Math.hypot(...loop.deep)),
  ),
  aside: times(loop.aside, 0.02),
  deep: times(loop.deep, 0.02),
});

/** How many faces go round something: what is thick, and what is thin. */
const AROUND = 10;
export const THIN = 6;

/** Something round: the skin over `loops`, closed at both its ends. */
export function rounded(
  { room, place }: Drafting,
  loops: readonly Loop[],
  stuff: Stuff,
  sides = AROUND,
): Quad[] {
  const [first, second] = loops;
  const [before, last] = loops.slice(-2);
  if (!first || !second || !before || !last) return [];
  const rings = [shut(first, second), ...loops, shut(last, before)].map(
    ({ at, aside, deep, drawn }) => {
      const centre = place(at, drawn);
      const way = (by: Vec3) => minus(place(plus(at, by), drawn), centre);
      return { centre, wide: way(aside), thick: way(deep) };
    },
  );
  return loft(rings, room, { ...stuff, sides });
}

/** A point of a hose: where on the sheet, how thick, and how far out of it. */
type Stem = readonly [x: number, y: number, thick: number, out?: number];

/** A hose along `stems`, every ring of it square to where it runs. */
export const hose = (stems: readonly Stem[]): Loop[] =>
  stems.map((stem, i) => {
    const [x, y, thick, out = 0] = stem;
    const [before, after] = [stems[i - 1] ?? stem, stems[i + 1] ?? stem];
    const [dx, dy] = unit([after[0] - before[0], after[1] - before[1], 0]);
    return {
      at: [x, y, out],
      aside: [-dy * thick, dx * thick, 0],
      deep: [0, 0, thick],
      drawn: [x, y, out],
    };
  });

/** The loop `along` the row of them, counted in loops. */
function loopAt(loops: readonly Loop[], along: number): Loop | null {
  const nth = clamp(Math.floor(along), 0, loops.length - 2);
  const [a, b] = [loops[nth], loops[nth + 1]];
  return a && b ? loopBetween(a, b, clamp01(along - nth)) : null;
}

/** Where a point of the sheet lies on something round: how far along its loops, and across the one there, -1 to 1. */
export type Lain = WithAlong & Wide;

/** How finely the loops are looked along, and how near its edge a pen still reaches. */
const LOOKS_ALONG = 12;
const REACHED = 0.88;

/** Where `[x, y]` of the sheet lies on what `loops` are round, as it was drawn. */
export function lainOn(loops: readonly Loop[], [x, y]: Flat): Lain {
  let best: Lain = { along: 0, across: 0 };
  let nearest = Infinity;
  for (let step = 0; step <= (loops.length - 1) * LOOKS_ALONG; step++) {
    const along = step / LOOKS_ALONG;
    const loop = loopAt(loops, along);
    if (!loop) break;
    const off: Vec3 = [x - loop.at[0], y - loop.at[1], 0];
    const across = clamp(
      dot(off, loop.aside) / dot(loop.aside, loop.aside),
      -REACHED,
      REACHED,
    );
    const gap = Math.hypot(...minus(off, times(loop.aside, across)));
    if (gap < nearest) {
      nearest = gap;
      best = { along, across };
    }
  }
  return best;
}

/** The place on `loops` where `lain` is, on their near side or their far one, `proud` of them by pixels. */
export function spotOn(
  loops: readonly Loop[],
  { along, across }: Lain,
  isNear: boolean,
  proud = 2,
): Spot[] {
  const loop = loopAt(loops, along);
  if (!loop) return [];
  const { at, aside, deep, drawn } = loop;
  const deeper = Math.sqrt(1 - across * across) * (isNear ? 1 : -1);
  const out = unit(
    plus(
      times(aside, across / dot(aside, aside)),
      times(deep, deeper / dot(deep, deep)),
    ),
  );
  const on = plus(at, plus(times(aside, across), times(deep, deeper)));
  return [{ at: plus(on, times(out, proud)), out, drawn }];
}
