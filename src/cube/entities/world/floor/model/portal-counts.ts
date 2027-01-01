import { roomsAcross } from '@/cube/shared/lib/room-shape';

import type { Cell, Floored } from '../../room';
import { DEEPEST_FLOOR } from './dice';

/**
 * How many portals a floor holds and how they group into families: a head,
 * on the family's shallowest floor, and its members on floors below. The law
 * of a jump is the one picked on the cube simulations artifact's «Прыжок
 * через 7» tab («Вовин-2»), whose `jump-model.js` this module reproduces in
 * integers.
 */
export const PORTALS = {
  /** The first floor with portals: all of its are heads, having no floor above. */
  first: 6,
  /** The last floor: all of its are members, having no floor below. */
  last: DEEPEST_FLOOR as number,
  /**
   * One portal per this many rooms: ~15.5 rooms a door, one door in 31 a
   * portal. Floor 6 holds two at any value from 410 to 682.
   */
  roomsPerPortal: 480n,
  /** How long a family leads to one floor, every family turning on the same tick. */
  periodMs: 60_000,
  /** Jumps peak at every multiple of this many floors, up and down alike. */
  peak: 7,
  /** Each floor off the nearest multiple makes a jump `num/den` times rarer. */
  offPeak: { num: 9n, den: 4n },
  /** Each further multiple is this many times rarer than the one before. */
  perMultiple: 4n,
} as const;

/**
 * How many rooms across a tile of a floor is, as a power of two and as a number.
 * A tile holds one portal at the most, so a floor may have one per 16 rooms, and
 * has a wall for one, whatever its rooms are.
 */
export const PORTAL_TILE_LEVEL = 2n;
export const PORTAL_TILE = 1n << PORTAL_TILE_LEVEL;

export const tileOf = ({ x, y }: Cell): Cell => ({
  x: x >> PORTAL_TILE_LEVEL,
  y: y >> PORTAL_TILE_LEVEL,
});

/** The north-west room of a tile. */
export const cornerOfTile = ({ x, y }: Cell): Cell => ({
  x: x << PORTAL_TILE_LEVEL,
  y: y << PORTAL_TILE_LEVEL,
});

export const hasPortals = (n: number): boolean =>
  Number.isInteger(n) && n >= PORTALS.first && n <= PORTALS.last;

/** How many portals floor `n` holds, numbered from 0: heads first, then members. */
export function portalCount(n: number): bigint {
  if (!hasPortals(n)) return 0n;
  const per = PORTALS.roomsPerPortal;
  const rounded = (roomsAcross(n) ** 2n + per / 2n) / per;
  return rounded < 1n ? 1n : rounded;
}

/** The longest jump there is, from the first floor to the last. */
const LONGEST_JUMP = PORTALS.last - PORTALS.first;
/** The most multiples of the peak a jump's weight sums. */
const MULTIPLES = Math.ceil(LONGEST_JUMP / PORTALS.peak) + 1;

/**
 * How much a jump of `d` floors weighs, up or down: the sum over the
 * multiples `j·peak` of `(den/num)^|j·peak − d| · perMultiple^−(j − 1)`, for
 * `j` up to `⌈d / peak⌉ + 1`. Scaled into a whole number, so only ratios of
 * weights mean anything — and no float power, which engines may round
 * differently, ever enters the world.
 */
function lawOf(d: number): bigint {
  const { peak, offPeak, perMultiple } = PORTALS;
  let weight = 0n;
  for (let j = 1; j <= Math.ceil(d / peak) + 1; j += 1) {
    const off = BigInt(Math.abs(j * peak - d));
    weight +=
      offPeak.den ** off *
      offPeak.num ** (BigInt(LONGEST_JUMP) - off) *
      perMultiple ** BigInt(MULTIPLES - j);
  }
  return weight;
}

const WEIGHTS: readonly bigint[] = Array.from(
  { length: LONGEST_JUMP + 1 },
  (_, d) => (d === 0 ? 0n : lawOf(d)),
);

/** `lawOf(d)`, for a jump the building has room for; 0 for any other. */
export const jumpWeight = (d: number): bigint => WEIGHTS[d] ?? 0n;

/** The mean of the law over jumps `d` for which `reaches(d)`, weighted by it. */
function meanJump(longest: number, reaches: (d: number) => boolean): number {
  let [weight, sum] = [0n, 0n];
  for (let d = 1; d <= longest; d += 1) {
    if (!reaches(d)) continue;
    weight += jumpWeight(d);
    sum += BigInt(d) * jumpWeight(d);
  }
  return weight === 0n ? 0 : Number(sum) / Number(weight);
}

/**
 * A floor's members, split into bands by how far up their head stands: band
 * `d` holds a share of them in proportion to `jumpWeight(d)`, rounded by
 * largest remainder so the bands add up to the floor's members exactly.
 * Members are numbered band by band; `start[d]` is band `d`'s first.
 */
type Bands = { size: readonly bigint[]; start: readonly bigint[] };

function bandsOf(n: number, members: bigint): Bands {
  const climbs = Array.from({ length: n - PORTALS.first }, (_, i) => i + 1);
  const total = climbs.reduce((sum, d) => sum + jumpWeight(d), 0n);
  const size: bigint[] = [0n];
  const remainders: Array<[bigint, number]> = [];
  let left = members;
  for (const d of climbs) {
    const share = members * jumpWeight(d);
    size[d] = share / total;
    left -= share / total;
    remainders.push([share % total, d]);
  }
  remainders.sort(([a, d], [b, e]) => (a === b ? d - e : a > b ? -1 : 1));
  for (const [, d] of remainders) {
    if (left === 0n) break;
    size[d] = (size[d] ?? 0n) + 1n;
    left -= 1n;
  }
  const start: bigint[] = [0n];
  let at = 0n;
  for (const d of climbs) {
    start[d] = at;
    at += size[d] ?? 0n;
  }
  return { size, start };
}

const bandSize = (bands: Bands | undefined, d: number): bigint =>
  bands?.size[d] ?? 0n;

function lesser(a: bigint, b: bigint): bigint {
  if (a < b) return a;
  return b;
}

/**
 * The mean floors a head of a floor with `heads` heads drops, over the heads
 * with any member: head `g` has one on the floor `d` below only where that
 * floor's band `d` holds a member for it, `g < band`, and rolls the law over
 * those.
 */
function meanDrop(heads: bigint, bandsBelow: readonly bigint[]): number {
  const cuts = [...new Set(bandsBelow.map((band) => lesser(band, heads)))]
    .filter((cut) => cut > 0n)
    .toSorted((a, b) => (a < b ? -1 : 1));
  let [previous, covered, drop] = [0n, 0, 0];
  for (const cut of cuts) {
    const mean = meanJump(bandsBelow.length - 1, (d) => {
      const band = bandsBelow[d];
      return band !== undefined && band >= cut;
    });
    const span = Number(cut - previous);
    covered += span;
    drop += span * mean;
    previous = cut;
  }
  return covered === 0 ? 0 : drop / covered;
}

/** The fixed-point scale a head share is rounded at before it meets a `bigint`. */
const SHARE_SCALE = 1e12;
/** How many passes the head counts may take to settle before that is a bug. */
const MOST_PASSES = 32;

type Network = { heads: readonly bigint[]; bands: readonly Bands[] };

/**
 * Floor `m`'s heads, given the bands of every floor below it: the share that
 * weighs its heads' mean drop against its members' mean climb,
 * `share · drop = (1 − share) · climb`, at least one head on a floor of two
 * portals or more, and never more heads than the widest band below holds
 * members for — so every head has a member.
 */
function headsOf(m: number, guess: bigint, bands: readonly Bands[]): bigint {
  const portals = portalCount(m);
  const below = Array.from({ length: PORTALS.last - m + 1 }, (_, d) =>
    d === 0 ? 0n : bandSize(bands[m + d], d),
  );
  const climb = meanJump(m - PORTALS.first, () => true);
  const drop = meanDrop(guess, below);
  const share = climb / (climb + drop);
  const scale = BigInt(SHARE_SCALE);
  const scaled = BigInt(Math.round(share * SHARE_SCALE));
  let heads = (2n * portals * scaled + scale) / (2n * scale);
  if (heads < 1n && portals > 1n) heads = 1n;
  let widest = 0n;
  for (const band of below) if (band > widest) widest = band;
  return lesser(lesser(heads, widest), portals);
}

/**
 * One sweep from the bottom up: each floor's heads from the bands below it,
 * then its own bands from its members. A head's mean drop counts the heads of
 * the sweep before, so the sweeps repeat until no floor's count moves.
 */
function sweep(guess: readonly bigint[]): Network {
  const { first, last } = PORTALS;
  const heads: bigint[] = [];
  const bands: Bands[] = [];
  for (let n = last; n >= first; n -= 1) {
    const prior = guess[n] ?? 0n;
    if (n === last) heads[n] = 0n;
    else if (n === first) heads[n] = portalCount(n);
    else heads[n] = headsOf(n, prior, bands);
    bands[n] = bandsOf(n, portalCount(n) - (heads[n] ?? 0n));
  }
  return { heads, bands };
}

const NETWORK: Network = (() => {
  const { first, last } = PORTALS;
  let network = sweep(
    Array.from({ length: last + 1 }, (_, n) => portalCount(n) / 2n),
  );
  for (let pass = 1; pass <= MOST_PASSES; pass += 1) {
    const prior = network.heads;
    const next = sweep(prior);
    const settled = next.heads.every((heads, n) => heads === prior[n]);
    network = next;
    if (!settled) continue;
    // A band belongs to the floor `d` above, so that floor must hold a head.
    for (let n = first; n < last; n += 1) {
      if ((network.heads[n] ?? 0n) < 1n)
        throw new Error(`Floor ${n} has no head`);
    }
    return network;
  }
  throw new Error(`Head counts did not settle in ${MOST_PASSES} passes`);
})();

/** How many of floor `n`'s portals head a family. */
export const headCount = (n: number): bigint => NETWORK.heads[n] ?? 0n;

/** How many of floor `n`'s portals are members of a family headed above. */
export const memberCount = (n: number): bigint => portalCount(n) - headCount(n);

/** How many of floor `n`'s members climb `d` floors. */
export const climbBand = (n: number, d: number): bigint =>
  bandSize(NETWORK.bands[n], d);

/** A portal's number among its floor's portals, or a head's among its heads. */
export type Numbered = { number: bigint };

/** A portal by its floor and its number there, which say all of it but its wall. */
export type Listed = Floored & Numbered;

/** An arithmetic run of member numbers: `first`, `first + step`, …, `count` of them. */
type Run = { first: bigint; step: bigint; count: bigint };

/**
 * Floor `n`'s members of `head`'s family, numbered among the floor's
 * members. Member `i` of band `d` belongs to head `i mod headCount(n − d)`,
 * so a head finds its members on any floor by arithmetic, listing nobody's.
 */
export function membersOf(head: Listed, n: number): Run {
  const d = n - head.n;
  const step = headCount(head.n);
  const size = climbBand(n, d);
  const start = NETWORK.bands[n]?.start[d] ?? 0n;
  const count =
    d >= 1 && size > head.number ? (size - head.number + step - 1n) / step : 0n;
  return { first: start + head.number, step, count };
}

/** The head of the family member `member` of floor `n` belongs to. */
export function headOf(n: number, member: bigint): Listed {
  const bands = NETWORK.bands[n];
  for (let d = 1; d <= n - PORTALS.first; d += 1) {
    const start = bands?.start[d] ?? 0n;
    if (member >= start && member < start + climbBand(n, d)) {
      return { n: n - d, number: (member - start) % headCount(n - d) };
    }
  }
  throw new RangeError(`Floor ${n} has no member ${member}`);
}
