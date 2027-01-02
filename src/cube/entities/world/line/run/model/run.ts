/**
 * A whole line's track end to end, and the places its trains stand at. Every
 * point of it has its distance along the line, so a train is one number on it.
 *
 * Only sums, products, quotients and square roots may enter, as in `tracks`.
 */
import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  type Crossroads,
  isSameSpot,
  lengthBetween,
  type Spot,
  wayBetween,
} from '../../grid';
import { type LineToldOf, stretchBetween, type WholeLine } from '../../network';
import { type Crossing, TRACK_BY, type Tracks } from '../../track';

/** A line whose trains' stands are known: how far along it, in rooms from its first crossroads, the middle of a train is at each station, in turn. */
export type LineWithStands = LineToldOf & { stands: readonly number[] };

/** A line's track as one. All distances along it are told as its stands are, below 0 on another line's track before its first crossroads. */
export type Run = LineWithStands & {
  /** Where its points are, east and south, and how far along each is. */
  xs: Float64Array<ArrayBuffer>;
  ys: Float64Array<ArrayBuffer>;
  alongs: Float64Array<ArrayBuffer>;
  /** What there is at each, by `TRACK_BY`. */
  by: Uint8Array<ArrayBuffer>;
  /** How far along its last crossroads is, or, once round, its first. */
  extent: number;
};

/** A stretch of a line from one of its crossroads to the next, the way the line goes. */
type Joint = readonly [from: Crossroads, to: Crossroads];

/** What of a line is laid: what it goes by, and a stretch of another's past each end where the track goes on. */
function jointsOf({ past, isCircle, beyond }: WholeLine): readonly Joint[] {
  const [before, after] = beyond;
  const all = [
    ...(before === null ? [] : [before]),
    ...past,
    ...(isCircle ? past.slice(0, 1) : []),
    ...(after === null ? [] : [after]),
  ];
  return all.slice(1).flatMap((to, nth): Joint[] => {
    const from = all[nth];
    return from === undefined ? [] : [[from, to]];
  });
}

/**
 * Lays `line` a stretch at a time, yielding after each: a whole one takes
 * longer than anybody waiting for a frame has.
 */
export function* laying(
  { trackBy }: Tracks,
  line: WholeLine,
): Generator<undefined, Run> {
  const { number, past, halts, isCircle, beyond, met } = line;
  const points: Spot[] = [];
  const alongs: number[] = [];
  const by: number[] = [];
  /** How far along each crossroads is, from wherever laying began. */
  const at: number[] = [0];
  /** How far from either end of the line a train stands that ends there. */
  const short: [number, number] = [0, 0];
  const joints = jointsOf(line);
  for (const [nth, [from, to]] of joints.entries()) {
    const track = trackBy(...stretchBetween(from, to));
    if (track === null) throw new Error('No track where a line goes on');
    const isOnward = isSameSpot(track.joins[0], from);
    const begun = at.at(-1) ?? 0;
    let gone = begun;
    const inTurn = [...track.points.entries()];
    for (const [place, spot] of isOnward ? inTurn : inTurn.toReversed()) {
      // A stretch begins where the one before it ended.
      const since = lengthBetween(points.at(-1) ?? spot, spot);
      if (gone === begun && nth > 0 && since < 1e-6) continue;
      gone += since;
      points.push(spot);
      alongs.push(gone);
      by.push(track.by[place] ?? TRACK_BY.nothing);
    }
    at.push(gone);
    for (const end of [0, 1] as const) {
      const isEnd = nth === (end === 0 ? 0 : joints.length - 1);
      if (isCircle || beyond[end] !== null || !isEnd) continue;
      const isFirst = (end === 0) === isOnward;
      const stand = track.stands[isFirst ? 0 : 1];
      if (stand === null) throw new Error('No stand where a line ends');
      short[end] = isFirst ? stand : gone - begun - stand;
    }
    yield;
  }
  const isBegunBefore = beyond[0] !== null;
  const start = isBegunBefore ? (at[1] ?? 0) : 0;
  const placeOf = (nth: number): number =>
    (at[isBegunBefore ? nth + 1 : nth] ?? 0) - start;
  const extent = placeOf(isCircle ? past.length : past.length - 1);
  const standAt = (nth: number): number => {
    if (isCircle) return placeOf(nth);
    if (nth === 0 && beyond[0] === null) return short[0];
    if (nth === past.length - 1 && beyond[1] === null) return extent - short[1];
    return placeOf(nth);
  };
  return {
    number,
    isCircle,
    met,
    xs: Float64Array.from(points, ([x]) => x),
    ys: Float64Array.from(points, ([, y]) => y),
    alongs: Float64Array.from(alongs, (one) => one - start),
    by: Uint8Array.from(by),
    stands: halts.map((nth) => standAt(nth)),
    extent,
  };
}

/** The last of `sorted`, rising, that is no more than `value`, by its place, and never the very last of them. */
export function placeIn(sorted: Float64Array, value: number): number {
  let [low, high] = [0, Math.max(0, sorted.length - 2)];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((sorted[middle] ?? Infinity) <= value) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** A distance along a run as its points have it: round a circle line, whatever it is. */
const turnedRound = ({ isCircle, extent }: Run, along: number): number =>
  isCircle ? along - Math.floor(along / extent) * extent : along;

const spotOf = ({ xs, ys }: Run, nth: number): Spot => [
  xs[nth] ?? 0,
  ys[nth] ?? 0,
];

/** Which way a run goes at one of its points: along the two beside it. */
function wayOf(run: Run, nth: number): Spot {
  const last = run.alongs.length - 1;
  const beside = (by: number): number => {
    if (!run.isCircle) return clamp(nth + by, 0, last);
    // Its last point is its first one over again.
    return nth + by < 0 ? last - 1 : nth + by > last ? 1 : nth + by;
  };
  return wayBetween(spotOf(run, beside(-1)), spotOf(run, beside(1)));
}

/** What there is so far along a run, by `TRACK_BY`. */
export const besideRun = (run: Run, along: number): number =>
  run.by[placeIn(run.alongs, turnedRound(run, along))] ?? TRACK_BY.nothing;

/** From where to where along a run the platform is that is beside it at `along`; null where none is. */
export function platformAlong(
  run: Run,
  along: number,
): readonly [from: number, to: number] | null {
  const on = turnedRound(run, along);
  const last = run.alongs.length - 1;
  // A circle line's last point is its first one over again.
  const roundsBy = (nth: number): number =>
    run.isCircle ? Math.floor(nth / last) : 0;
  const isPlatform = (nth: number): boolean =>
    run.by[nth - roundsBy(nth) * last] === TRACK_BY.platform;
  const alongOf = (nth: number): number => {
    const rounds = roundsBy(nth);
    return (run.alongs[nth - rounds * last] ?? on) + rounds * run.extent;
  };
  const here = placeIn(run.alongs, on);
  if (!isPlatform(here)) return null;
  let [first, final] = [here, here];
  while (isPlatform(first - 1)) first -= 1;
  while (isPlatform(final + 1)) final += 1;
  const turned = along - on;
  return [alongOf(first) + turned, alongOf(final) + turned];
}

/** Where a run is so far along it, and which way it goes there. */
export function crossingAt(run: Run, along: number): Crossing {
  const on = turnedRound(run, along);
  const nth = placeIn(run.alongs, on);
  const [from, to] = [run.alongs[nth] ?? 0, run.alongs[nth + 1] ?? 0];
  const share = clamp((on - from) / (to - from), 0, 1);
  const [a, b] = [spotOf(run, nth), spotOf(run, nth + 1)];
  const [wayA, wayB] = [wayOf(run, nth), wayOf(run, nth + 1)];
  const between = (one: Spot, other: Spot): Spot => [
    lerp(one[0], other[0], share),
    lerp(one[1], other[1], share),
  ];
  return {
    at: between(a, b),
    way: wayBetween([0, 0], between(wayA, wayB)),
  };
}

/** How far to either side of a place its bend is told by, in rooms: as far as a carriage reaches. */
const BEND_BY = 2;

/** How hard a run bends so far along it: 1 over the bend's radius in rooms, above 0 to the right. */
export function bendAt(run: Run, along: number): number {
  const [before, after] = [
    crossingAt(run, along - BEND_BY).way,
    crossingAt(run, along + BEND_BY).way,
  ];
  return (before[0] * after[1] - before[1] * after[0]) / (2 * BEND_BY);
}
