import { type Memo, memo } from '@/dice/shared/lib/memo';

import { ascending, doorwayOf, unbarred } from './doorways';
import {
  drawBelow,
  EDGES,
  halfOf,
  type Partition,
  partitionKey,
  passageOf,
  type RolledMaze,
  spotOf,
  wallOf,
  WIDE_BITS,
} from './maze';
import {
  hasPortals,
  type Head,
  headCount,
  headOf,
  jumpWeight,
  membersOf,
  type Numbered,
  portalCount,
  PORTALS,
} from './portal-counts';
import type { InRoomOf } from './room';
import { type DoorWall, isInnerWall, isSameWall } from './wall-frame';

/**
 * The shallowest block level whose partitions may hold a portal: two walls an
 * arm, so one is left once the passage or a doorway has taken the other.
 */
const SITE_LEVEL = 2;

/** How many blocks of `level` floor `n` has along each side. */
const blocksAcross = (n: number, level: number): bigint =>
  1n << BigInt(n - 1 - level);

const sitesAt = (n: number, level: number): bigint =>
  4n * blocksAcross(n, level) ** 2n;

/** How many sites — partitions a portal may stand on — floor `n` has. */
export function siteCount(n: number): bigint {
  let total = 0n;
  for (let level = n - 1; level >= SITE_LEVEL; level -= 1) {
    total += sitesAt(n, level);
  }
  return total;
}

/** Site `index` of floor `n`: the top level first, its blocks row by row. */
export function siteAt(n: number, index: bigint): Partition {
  let rest = index;
  for (let level = n - 1; level >= SITE_LEVEL; level -= 1) {
    const count = sitesAt(n, level);
    if (rest < count) {
      const across = blocksAcross(n, level);
      const block = rest / 4n;
      const arm = EDGES[Number(rest % 4n)] ?? 'north';
      return { n, level, x: block % across, y: block / across, arm };
    }
    rest -= count;
  }
  throw new RangeError(`Floor ${n} has no site ${index}`);
}

/** `siteAt`'s inverse, for a partition of `SITE_LEVEL` or above. */
export function siteIndex({ n, level, x, y, arm }: Partition): bigint {
  let before = 0n;
  for (let above = n - 1; above > level; above -= 1) {
    before += sitesAt(n, above);
  }
  const block = y * blocksAcross(n, level) + x;
  return before + block * 4n + BigInt(EDGES.indexOf(arm));
}

type Permutation = {
  size: bigint;
  forward: (index: bigint) => bigint;
  inverse: (index: bigint) => bigint;
};

const ROUNDS = [0, 1, 2, 3] as const;

/**
 * Floor `n`'s keyed bijection between its sites and `[0, siteCount(n))`, so a
 * site and the number it carries are each found from the other without
 * listing anyone: a four-round Feistel network over the smallest even bit
 * width that holds them, walked until it lands inside.
 */
export function sitePermutation(rolled: RolledMaze, n: number): Permutation {
  const size = siteCount(n);
  let bits = 1n;
  while (1n << (2n * bits) < size) bits += 1n;
  const mask = (1n << bits) - 1n;
  const mix = (round: number, half: bigint): bigint => {
    const { high, low } = rolled.portal.mix.at({ n, round, half });
    return ((high << WIDE_BITS) | low) & mask;
  };
  const encode = (index: bigint): bigint => {
    let [left, right] = [index >> bits, index & mask];
    for (const round of ROUNDS) {
      [left, right] = [right, left ^ mix(round, right)];
    }
    return (left << bits) | right;
  };
  const decode = (index: bigint): bigint => {
    let [left, right] = [index >> bits, index & mask];
    for (const round of ROUNDS.toReversed()) {
      [left, right] = [right ^ mix(round, left), left];
    }
    return (left << bits) | right;
  };
  const walked = (step: (index: bigint) => bigint) => (index: bigint) => {
    let landed = step(index);
    while (landed >= size) landed = step(landed);
    return landed;
  };
  return { size, forward: walked(encode), inverse: walked(decode) };
}

/**
 * A door that leads to another floor: its wall, and its number among its
 * floor's portals. Each belongs to one family, which leads to one of its
 * floors at a time.
 */
export type Portal = Numbered & { wall: DoorWall };

/**
 * The wall `partition`'s portal takes: uniform among its walls but the native
 * passage and the doorway, so a portal never stands where either does. A
 * `SITE_LEVEL` arm with a passage is never far enough round for a doorway, so
 * a wall is always left.
 */
function portalOffset(rolled: RolledMaze, partition: Partition): bigint {
  const barred = [passageOf(rolled, partition), doorwayOf(rolled, partition)]
    .filter((offset) => offset !== null)
    .toSorted(ascending);
  const allowed = halfOf(partition.level) - BigInt(barred.length);
  if (allowed <= 0n) {
    throw new Error(`No wall left for a portal: ${partitionKey(partition)}`);
  }
  const at = rolled.portal.wall.at(partition).at(partition.arm);
  return unbarred(drawBelow(at, allowed), barred);
}

function sited(rolled: RolledMaze, site: Partition, number: bigint): Portal {
  const { n } = site;
  const { across, x, y } = wallOf(site, portalOffset(rolled, site));
  const wall = { n, x, y, isEast: across === 'east' };
  return { wall, number };
}

/** Portal `number` of floor `n`, for a number under `portalCount(n)`. */
export function portalNumbered(
  rolled: RolledMaze,
  n: number,
  number: bigint,
): Portal {
  if (number < 0n || number >= portalCount(n)) {
    throw new RangeError(`Floor ${n} has no portal ${number}`);
  }
  const site = siteAt(n, sitePermutation(rolled, n).inverse(number));
  return sited(rolled, site, number);
}

const memos = new WeakMap<RolledMaze, Memo<Portal | null>>();

/** The portal standing on `site`, if its number falls among its floor's. */
function portalOn(rolled: RolledMaze, site: Partition): Portal | null {
  const kept = memos.get(rolled) ?? memo<Portal | null>();
  memos.set(rolled, kept);
  return kept(partitionKey(site), () => {
    const number = sitePermutation(rolled, site.n).forward(siteIndex(site));
    return number < portalCount(site.n) ? sited(rolled, site, number) : null;
  });
}

/** The portal on `wall`, or null: on a floor with none, or a wall without. */
export function portalAt(rolled: RolledMaze, wall: DoorWall): Portal | null {
  const { n, x, y, isEast } = wall;
  if (!hasPortals(n) || !isInnerWall(wall)) return null;
  const across = isEast ? 'east' : 'south';
  const { partition } = spotOf(n, { across, x, y });
  if (partition.level < SITE_LEVEL) return null;
  const found = portalOn(rolled, partition);
  return found && isSameWall(found.wall, wall) ? found : null;
}

/** The most portals `portalsOf` lists, which floor 12's 8738 still fit under. */
const LISTED_MOST = 2n ** 14n;

/** Every portal of floor `n` by number, for a floor shallow enough to list. */
export function portalsOf(rolled: RolledMaze, n: number): Portal[] {
  const count = portalCount(n);
  if (count > LISTED_MOST) {
    throw new RangeError(`Floor ${n} has ${count} portals, too many to list`);
  }
  return Array.from({ length: Number(count) }, (_, number) =>
    portalNumbered(rolled, n, BigInt(number)),
  );
}

/** How many of the shallowest floors with portals `portalLaw` reads, each listed in milliseconds. */
const LAW_FLOORS = 2;

/**
 * Where the law stands `rolled`'s portals, as text: the walls of its
 * shallowest floors' portals, which any change to that law moves. An answer
 * about a portal's place kept across page loads keys on it.
 */
export const portalLaw = (rolled: RolledMaze): string =>
  Array.from({ length: LAW_FLOORS }, (_, at) => PORTALS.first + at)
    .flatMap((n) => portalsOf(rolled, n))
    .map(
      ({ wall: { n, x, y, isEast } }) => `${n}/${x}/${y}${isEast ? 'E' : 'S'}`,
    )
    .join(',');

/** The head of `portal`'s family: itself, or a member's head. */
function headFor({ wall: { n }, number }: Portal): Head {
  const heads = headCount(n);
  return number < heads ? { n, number } : headOf(n, number - heads);
}

/**
 * A family by its head, and its floors weighted for their turns as the active
 * one: each floor below holding a member by `jumpWeight` of its depth under
 * the head, and the head's own as much as all of those together — so half
 * the minutes it leads up to its head, half down among its members. #301
 * has the odds against other weights.
 */
type Family = {
  head: Head;
  floors: ReadonlyArray<{ m: number; weight: bigint }>;
  total: bigint;
};

function familyAt(head: Head): Family {
  const below = Array.from(
    { length: PORTALS.last - head.n },
    (_, i) => head.n + 1 + i,
  )
    .filter((m) => membersOf(head, m).count > 0n)
    .map((m) => ({ m, weight: jumpWeight(m - head.n) }));
  const rest = below.reduce((sum, { weight }) => sum + weight, 0n);
  if (rest === 0n)
    throw new Error(`Head ${head.n}/${head.number} has no member`);
  return {
    head,
    floors: [{ m: head.n, weight: rest }, ...below],
    total: 2n * rest,
  };
}

/**
 * The floor `family` leads to during `epoch`, and the number there of the
 * portal it leads to: the head, or a member rolled among the floor's.
 */
function activeOf(
  rolled: RolledMaze,
  { head, floors, total }: Family,
  epoch: number,
): Numbered & { floor: number } {
  const { n, number } = head;
  const draws = rolled.portal.family.at({ n, head: number, epoch });
  let rest = drawBelow(draws.floor, total);
  for (const { m, weight } of floors) {
    if (rest >= weight) {
      rest -= weight;
      continue;
    }
    if (m === n) return { floor: m, number };
    const { first, step, count } = membersOf(head, m);
    const member = first + drawBelow(draws.member, count) * step;
    return { floor: m, number: headCount(m) + member };
  }
  throw new Error(`Head ${n}/${number} drew past its floors`);
}

const epochOf = (epochMs: number): number =>
  Math.floor(epochMs / PORTALS.periodMs);

/** The head `portal`'s family hangs from, whose wall rolls the family's paint. */
export function familyOf(rolled: RolledMaze, portal: Portal): Portal {
  const { n, number } = headFor(portal);
  return number === portal.number && n === portal.wall.n
    ? portal
    : portalNumbered(rolled, n, number);
}

/** The far end of a crossing: the portal come out of, and the room stood in. */
export type PortalTarget = InRoomOf & { portal: Portal };

/** Whether `active` is `portal` itself, which then leads nowhere but back. */
const isItself = (
  active: Numbered & { floor: number },
  portal: Portal,
): boolean => active.floor === portal.wall.n && active.number === portal.number;

/**
 * Where `portal` leads at `epochMs`, for one crossing it `toward` its east or
 * south room (1) or its west or north one (−1): the portal its family leads
 * to, on its own floor as readily as any other, and the room beyond it on the
 * same side. Null while `portal` is shut: while its family leads to it.
 */
export function portalTarget(
  rolled: RolledMaze,
  portal: Portal,
  toward: 1 | -1,
  epochMs: number,
): PortalTarget | null {
  const active = activeOf(rolled, familyAt(headFor(portal)), epochOf(epochMs));
  if (isItself(active, portal)) return null;
  const far = portalNumbered(rolled, active.floor, active.number);
  const { n, x, y, isEast } = far.wall;
  const step = toward === 1 ? 1n : 0n;
  const room = isEast ? { n, x: x + step, y } : { n, x, y: y + step };
  return { portal: far, room };
}

/**
 * How many periods on `shutUntil` still looks: a portal holds its family's
 * turn at odds of one half at most, so one shut this long is shut at odds
 * under 2⁻⁶⁰.
 */
const SHUT_SCAN = 60;

/**
 * The first moment from `epochMs` on at which `portal` leads anywhere:
 * `epochMs` itself for an open one, the start of the first period its family
 * turns from it for a shut one, and null for one still shut `SHUT_SCAN`
 * periods on.
 */
export function shutUntil(
  rolled: RolledMaze,
  portal: Portal,
  epochMs: number,
): number | null {
  const family = familyAt(headFor(portal));
  const now = epochOf(epochMs);
  for (let epoch = now; epoch <= now + SHUT_SCAN; epoch += 1) {
    if (isItself(activeOf(rolled, family, epoch), portal)) continue;
    return epoch === now ? epochMs : epoch * PORTALS.periodMs;
  }
  return null;
}
