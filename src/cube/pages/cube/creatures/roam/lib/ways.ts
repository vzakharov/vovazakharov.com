import { clamp, lerp } from '@/scene/shared/lib/ease';

import type { Heading, InRoom } from '@/cube/entities/world';
import {
  cellMiddle,
  CELLS,
  cellUnder,
  type Floor,
  type Measured,
} from '@/cube/features/decor';

import { gapBetween } from './spots';

/** How much dearer a step is hard against a thing, and right through one: dear enough to go round the whole room for, and no more, so that there is always a way. */
const SQUEEZING = 12;
const CLIMBING_OVER = 90;

/** How many cells of a way in a row may be out of sight of its last corner before a corner is made. */
const CUTS_WITHIN = 12;

/** How far from its corner a way starts to turn, in room sides. */
const ROUNDED = 0.07;
/** How far ahead and behind the way it looks is told by. */
const SEES_AHEAD = 0.03;

/** The eight cells about one, by how far they are from it. */
export const CELLS_ABOUT = [-1, 0, 1].flatMap((down) =>
  [-1, 0, 1]
    .filter((over) => over !== 0 || down !== 0)
    .map((over) => ({ over, down, far: Math.hypot(over, down) })),
);

const midCell = (cell: number): InRoom => ({
  u: cellMiddle(cell % CELLS),
  v: cellMiddle(Math.floor(cell / CELLS)),
});

/** What a step costs somebody of such a `girth` a place so far `away` from anything, in cells of open floor. */
export function costOf(away: number, girth: number): number {
  if (away >= girth) return 1;
  const tight = 1 - away / girth;
  return 1 + SQUEEZING * tight + (away <= 0 ? CLIMBING_OVER : 0);
}

/**
 * The cheapest way from every cell to `to`, as the cell to go on to from each:
 * worked out from `to` outwards, a cell being gone back to whenever a cheaper
 * way from it is found.
 */
function onwards(costs: Float64Array, to: number): Int32Array {
  const whole = new Float64Array(costs.length).fill(Infinity);
  const next = new Int32Array(costs.length).fill(-1);
  const isWaiting = new Uint8Array(costs.length);
  let waiting = [to];
  whole[to] = 0;
  while (waiting.length > 0) {
    const found: number[] = [];
    for (const cell of waiting) {
      isWaiting[cell] = 0;
      const [so, own] = [whole[cell] ?? 0, costs[cell] ?? 1];
      const column = cell % CELLS;
      for (const { over, down, far } of CELLS_ABOUT) {
        const other = cell + over + down * CELLS;
        const beside = column + over;
        if (beside < 0 || beside >= CELLS) continue;
        if (other < 0 || other >= costs.length) continue;
        const cost = so + (far * (own + (costs[other] ?? 1))) / 2;
        if (cost >= (whole[other] ?? 0) - 1e-9) continue;
        whole[other] = cost;
        next[other] = cell;
        if (isWaiting[other] === 1) continue;
        isWaiting[other] = 1;
        found.push(other);
      }
    }
    waiting = found;
  }
  return next;
}

/** The least room there is on the straight way from `a` to `b`. */
function tightest({ clearAt }: Measured, a: InRoom, b: InRoom): number {
  const steps = Math.ceil(gapBetween(a, b) * CELLS * 1.5) + 1;
  let least = Infinity;
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    least = Math.min(
      least,
      clearAt({ u: lerp(a.u, b.u, share), v: lerp(a.v, b.v, share) }),
    );
  }
  return least;
}

/**
 * The corners of the way over `floor` from `a` to `b`, both included, for
 * somebody of such a `girth`: round everything it can be got round, and as
 * straight as that leaves it.
 */
export function wayOver(
  floor: Floor,
  a: InRoom,
  b: InRoom,
  girth: number,
): InRoom[] {
  const costs = Float64Array.from(floor.clear, (away) => costOf(away, girth));
  const next = onwards(costs, cellUnder(b));
  const walked: InRoom[] = [a];
  for (
    let cell = next[cellUnder(a)] ?? -1;
    cell !== -1;
    cell = next[cell] ?? -1
  ) {
    walked.push(midCell(cell));
  }
  walked.push(b);
  return straightened(floor, walked, girth);
}

/** The way from one to the next of `walked`, all of its corners cut that somebody of such a `girth` has room to cut. */
export function straightened(
  floor: Measured,
  walked: readonly InRoom[],
  girth: number,
): InRoom[] {
  const corners = walked.slice(0, 1);
  for (let from = 0; from < walked.length - 1; ) {
    const here = walked[from];
    if (here === undefined) break;
    let reached = from + 1;
    let least = Infinity;
    for (let to = from + 1; to <= reached + CUTS_WITHIN; to += 1) {
      const there = walked[to];
      if (there === undefined) break;
      least = Math.min(least, girth, floor.clearAt(there));
      if (tightest(floor, here, there) >= least - 1e-3) reached = to;
    }
    const there = walked[reached];
    if (there !== undefined) corners.push(there);
    from = reached;
  }
  return corners;
}

/** A way as it is walked: how many room sides it `measures`, and where one is and looks `gone` so many along it. */
export type Way = { measures: number; at: (gone: number) => InRoom & Heading };

const between = (a: InRoom, b: InRoom, share: number): InRoom => ({
  u: lerp(a.u, b.u, share),
  v: lerp(a.v, b.v, share),
});

/** `corners` with each of them but the ends cut off by a bow. */
const bowed = (corners: readonly InRoom[]): InRoom[] =>
  corners.flatMap((corner, nth) => {
    const [last, next] = [corners[nth - 1], corners[nth + 1]];
    if (last === undefined || next === undefined) return [corner];
    const [before, after] = [
      gapBetween(corner, last),
      gapBetween(corner, next),
    ];
    if (before < 1e-6 || after < 1e-6) return [];
    const cut = Math.min(ROUNDED, before / 2, after / 2);
    const from = between(corner, last, cut / before);
    const to = between(corner, next, cut / after);
    return Array.from({ length: 9 }, (_, step) => {
      const share = step / 8;
      return between(
        between(from, corner, share),
        between(corner, to, share),
        share,
      );
    });
  });

/** Which two of the points a way is told by one is between, `gone` into it, and how much of the way from the one to the other; `gones` is how far along each is. */
export function reachedIn(
  gones: readonly number[],
  gone: number,
): { low: number; high: number; share: number } {
  const held = clamp(gone, 0, gones.at(-1) ?? 0);
  let [low, high] = [0, gones.length - 1];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if ((gones[middle] ?? 0) <= held) low = middle;
    else high = middle;
  }
  const [from, to] = [gones[low] ?? 0, gones[high] ?? 0];
  return { low, high, share: to > from ? (held - from) / (to - from) : 0 };
}

/** The way through `corners`, rounded at each. Of one point, or none that differ, there is no way to walk. */
export function walkable(corners: readonly InRoom[]): Way {
  const points = bowed(corners);
  const [first] = points;
  if (first === undefined) throw new Error('A way through nothing');
  const gones = [0];
  for (const [nth, point] of points.entries()) {
    const last = points[nth - 1];
    if (last !== undefined)
      gones.push((gones.at(-1) ?? 0) + gapBetween(last, point));
  }
  const measures = gones.at(-1) ?? 0;
  const placeAt = (gone: number): InRoom => {
    const { low, high, share } = reachedIn(gones, gone);
    return between(points[low] ?? first, points[high] ?? first, share);
  };
  return {
    measures,
    at: (gone) => {
      const held = clamp(gone, 0, measures);
      const [a, b] = [placeAt(held - SEES_AHEAD), placeAt(held + SEES_AHEAD)];
      return { ...placeAt(held), yaw: Math.atan2(b.v - a.v, b.u - a.u) };
    },
  };
}
