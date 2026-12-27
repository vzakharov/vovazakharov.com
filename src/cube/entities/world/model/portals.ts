import { type Memo, memo } from '@/dice/shared/lib/memo';

import type { RolledMaze } from './maze';
import type { GridSquare } from './maze-bends';
import {
  hasPortals,
  headCount,
  headOf,
  jumpWeight,
  type Listed,
  membersOf,
  type Numbered,
  portalCount,
  PORTALS,
} from './portal-counts';
import {
  numberOf,
  squareOfTile,
  tileNumbered,
  tileOf,
  tilesOf,
  wallOfTile,
} from './portal-tiles';
import type { Cell, Floored, InRoomOf } from './room';
import { squareKey } from './told-walls';
import { type DoorWall, isInnerWall, isSameWall } from './wall-frame';

/**
 * A door that leads to another floor: its wall, and its number among its
 * floor's portals. Each belongs to one family, which leads to one of its
 * floors at a time.
 */
export type Portal = Numbered & { wall: DoorWall };

const memos = new WeakMap<RolledMaze, Memo<Portal | null>>();

/** The portal standing in `tile`, if its number falls among its floor's. */
function portalIn(rolled: RolledMaze, tile: Cell & Floored): Portal | null {
  const kept = memos.get(rolled) ?? memo<Portal | null>();
  memos.set(rolled, kept);
  const { n, x: tx, y: ty } = tile;
  return kept(`${n}/${tx}/${ty}`, () => {
    const number = numberOf(rolled, n, tile);
    if (number >= portalCount(n)) return null;
    const { across, x, y } = wallOfTile(rolled, n, tile);
    return { wall: { n, x, y, isEast: across === 'east' }, number };
  });
}

/** Portal `number` of floor `n`, for a number under `portalCount(n)`. */
export function portalNumbered(
  rolled: RolledMaze,
  n: number,
  number: bigint,
): Portal {
  const found =
    number >= 0n && number < portalCount(n)
      ? portalIn(rolled, { n, ...tileNumbered(rolled, n, number) })
      : null;
  if (found === null) {
    throw new RangeError(`Floor ${n} has no portal ${number}`);
  }
  return found;
}

/** The portal on `wall`, or null: on a floor with none, or a wall without. */
export function portalAt(rolled: RolledMaze, wall: DoorWall): Portal | null {
  const { n } = wall;
  if (!hasPortals(n) || !isInnerWall(wall)) return null;
  const found = portalIn(rolled, { n, ...tileOf(wall) });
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

/** How many bits a `roll.wide()` draw spans. */
const WIDE_BITS = 64n;

/** A `roll.wide()` draw scaled to an integer uniform on `[0, count)`. */
const drawBelow = (wide: bigint, count: bigint): bigint =>
  (wide * count) >> WIDE_BITS;

/** `portal` by its floor and number. */
const listed = ({ wall: { n }, number }: Portal): Listed => ({ n, number });

/** The head of the family of a portal: itself, or a member's head. */
export function familyOf({ n, number }: Listed): Listed {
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
  head: Listed;
  floors: ReadonlyArray<{ m: number; weight: bigint }>;
  total: bigint;
};

function familyAt(head: Listed): Family {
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

/** The portal `family` leads to during `epoch`: the head, or a member rolled among those of a floor below. */
function activeOf(
  rolled: RolledMaze,
  { head, floors, total }: Family,
  epoch: number,
): Listed {
  const { n, number } = head;
  const draws = rolled.portal.family.at({ n, head: number, epoch });
  let rest = drawBelow(draws.floor, total);
  for (const { m, weight } of floors) {
    if (rest >= weight) {
      rest -= weight;
      continue;
    }
    if (m === n) return { n, number };
    const { first, step, count } = membersOf(head, m);
    const member = first + drawBelow(draws.member, count) * step;
    return { n: m, number: headCount(m) + member };
  }
  throw new Error(`Head ${n}/${number} drew past its floors`);
}

const epochOf = (epochMs: number): number =>
  Math.floor(epochMs / PORTALS.periodMs);

/** The far end of a crossing: the portal come out of, and the room stood in. */
export type PortalTarget = InRoomOf & { portal: Portal };

const isSame = (a: Listed, b: Listed): boolean =>
  a.n === b.n && a.number === b.number;

/**
 * The portal `portal` leads to at `epochMs`, null while it is shut: while its
 * family leads to it. Neither's wall is asked for, which may be on a floor
 * nothing of is laid.
 */
export function ledTo(
  rolled: RolledMaze,
  portal: Listed,
  epochMs: number,
): Listed | null {
  const active = activeOf(rolled, familyAt(familyOf(portal)), epochOf(epochMs));
  return isSame(active, portal) ? null : active;
}

/**
 * The squares of rooms the portals of `square` lead into at `epochMs`, each once.
 * No wall is asked for, theirs or the far ones', so it tells what is worth
 * laying before anything is.
 */
export function squaresLedTo(
  rolled: RolledMaze,
  square: GridSquare,
  epochMs: number,
): GridSquare[] {
  const { n } = square;
  if (!hasPortals(n)) return [];
  const count = portalCount(n);
  const found = tilesOf(square)
    .map((tile) => numberOf(rolled, n, tile))
    .filter((number) => number < count)
    .flatMap((number) => ledTo(rolled, { n, number }, epochMs) ?? [])
    .map((far) => squareOfTile(far.n, tileNumbered(rolled, far.n, far.number)));
  return [...new Map(found.map((far) => [squareKey(far), far])).values()];
}

/**
 * Where `portal` leads at `epochMs`, for one crossing it `toward` its east or
 * south room (1) or its west or north one (−1): the portal its family leads
 * to, on its own floor as readily as any other, and the room beyond it on the
 * same side. Null while `portal` is shut.
 */
export function portalTarget(
  rolled: RolledMaze,
  portal: Portal,
  toward: 1 | -1,
  epochMs: number,
): PortalTarget | null {
  const led = ledTo(rolled, listed(portal), epochMs);
  if (led === null) return null;
  const far = portalNumbered(rolled, led.n, led.number);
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
  const family = familyAt(familyOf(listed(portal)));
  const now = epochOf(epochMs);
  for (let epoch = now; epoch <= now + SHUT_SCAN; epoch += 1) {
    if (isSame(activeOf(rolled, family, epoch), listed(portal))) continue;
    return epoch === now ? epochMs : epoch * PORTALS.periodMs;
  }
  return null;
}
