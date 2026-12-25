import { type Quad, type Setting, WALL_HALF } from '@/cube/entities/world';

import type { Recipe } from '../../tools';
import { carriedQuads } from '../lib/carry';
import { spun } from '../lib/spin';
import {
  type Bounds,
  boundsOf,
  crowds,
  HUNG,
  INSIDE,
  isClear,
  overlap,
  WALKWAY,
  within,
} from './clear';

/** How far from a closed side's edge a thing keeps, clear of the corner's pillar. */
const CORNER = 0.045;

/** How near two things may stand. */
const APART = 0.004;

/** How many places a thing is tried in before the room goes without it. */
const TRIES = 6;

/** What a thing, or a room of them, is built of. */
export type Built = { quads: Quad[] };

/** How far off its wall a thing stands. */
type OffWall = { off: number };

/** One thing made in its own frame: as a wall behind it leaves it seen, and from all round. */
export type Made = Built & OffWall & { round: readonly Quad[] };

/** A thing's draws of the places it is tried in. */
type Spots = {
  spot: {
    at: (key: { t: number }) => { side: number; along: number; end: number };
  };
};

/** The point `share` of the way through `runs` laid end to end; null for none. */
function along(
  runs: ReadonlyArray<readonly [number, number]>,
  share: number,
): number | null {
  const whole = runs.reduce((sum, [first, last]) => sum + last - first, 0);
  let left = share * whole;
  for (const [first, last] of runs) {
    if (left <= last - first) return first + left;
    left -= last - first;
  }
  return runs.at(-1)?.[1] ?? null;
}

/** How far apart two things of one row stand. */
const ROW_GAP = 0.008;

/** The wall a thing has its back to, and its place along it. */
type Backed = {
  wall: number;
  /** Whether it stands off that wall, in the middle of the floor. */
  isMidway: boolean;
  /** Where along it the thing begins. */
  firstAt: number;
};

/** Where a thing was stood: its wall, and from where to where along it. */
export type Berth = Backed & { lastAt: number };

/** How far off its wall the back of what stands in the middle of the floor is. */
const TO_MIDDLE = 0.5 - WALL_HALF + ROW_GAP / 2;

/** Half the aisle left through a room's very middle, where bodies fall and arrive. */
const AISLE = 0.065;

/** One thing where it was stood. */
export type Berthed = Berth & Built;

/** Which place a thing is tried in: the last of its row's other side, or the draw's own. */
type Try = { attempt: number; beside: { of: Berth; isAfter: boolean } | null };

/** Where a thing `wide` across starts, the next of its row to `beside`. */
const placeBeside = (
  { of, isAfter }: NonNullable<Try['beside']>,
  wide: number,
): number => (isAfter ? of.lastAt + ROW_GAP : of.firstAt - ROW_GAP - wide);

/** Where a thing is carried to. */
type At = Backed & OffWall;

/** `quads` carried to where they start along `wall`, `off` it. */
function berthed(quads: readonly Quad[], { off, ...at }: At): Berthed {
  const own = boundsOf(quads);
  const { wall, firstAt } = at;
  const about = spun(wall, 0.5);
  return {
    ...at,
    lastAt: firstAt + own.most[0] - own.least[0],
    quads: carriedQuads(
      quads,
      ([x, y, z]) =>
        about([
          1 - WALL_HALF - off - (z - own.least[2]),
          y,
          firstAt + (x - own.least[0]),
        ]),
      ([x, y, z]) => spun(wall, 0)([-z, y, x]),
    ),
  };
}

/** `made` stood in the room where `at` puts it, or null where it cannot go. */
function stood(
  { closed }: Setting,
  { quads, off }: Made,
  cornered: boolean,
  { spot }: Spots,
  { attempt: t, beside }: Try,
): Berthed | null {
  const { side: sided, along: share, end } = spot.at({ t });
  const sides = closed.flatMap((isClosed, side) => (isClosed ? [side] : []));
  const side = beside?.of.wall ?? sides[Math.floor(sided * sides.length)];
  if (side === undefined) return null;
  // Along the east wall southwards, the north side is behind and the south
  // ahead; every other wall is that one turned.
  const shut = (neighbour: number) => closed[(side + neighbour) % 4] === true;
  const margin = (neighbour: number) => (shut(neighbour) ? CORNER : WALKWAY);
  const own = boundsOf(quads);
  const wide = own.most[0] - own.least[0];
  const [from, to] = [margin(3), 1 - margin(1) - wide];
  // Whatever of it is as high as the wall's signs stays out of their third.
  const high = quads.filter((quad) => {
    const { least, most } = boundsOf([quad]);
    return most[1] > HUNG.from + 1e-9 && least[1] < HUNG.to - 1e-9;
  });
  const hung = high.length === 0 ? null : boundsOf(high);
  const runs = (
    hung === null
      ? [[from, to] as const]
      : [
          [
            from,
            Math.min(to, HUNG.least - (hung.most[0] - own.least[0])),
          ] as const,
          [
            Math.max(from, HUNG.most - (hung.least[0] - own.least[0])),
            to,
          ] as const,
        ]
  ).filter(([first, last]) => first <= last);
  const placeDrawn = (): number | null => {
    const ends = [
      ...(shut(3) ? [runs.at(0)?.[0]] : []),
      ...(shut(1) ? [runs.at(-1)?.[1]] : []),
    ];
    const corner = ends[Math.floor(end * ends.length)];
    return cornered && t < 2 && corner !== undefined
      ? corner
      : along(runs, share);
  };
  const start = beside === null ? placeDrawn() : placeBeside(beside, wide);
  const isFree =
    beside === null ||
    runs.some(
      ([first, last]) => start !== null && first <= start && start <= last,
    );
  if (start === null || !isFree) return null;
  return berthed(quads, { wall: side, off, firstAt: start, isMidway: false });
}

/**
 * `made` in the middle of the floor, its back to that of whatever faces the
 * other way there, on one side of the aisle through the room's very middle.
 */
function stoodMidway(
  { round }: Made,
  wall: number,
  isAfter: boolean,
): Berthed | null {
  const { least, most } = boundsOf(round);
  const wide = most[0] - least[0];
  const start = isAfter ? 0.5 + AISLE : 0.5 - AISLE - wide;
  if (start < WALKWAY || start + wide > 1 - WALKWAY) return null;
  return berthed(round, {
    wall,
    off: TO_MIDDLE,
    firstAt: start,
    isMidway: true,
  });
}

/** The places on either side of `last` in its row. */
const besides = (last: Berth | null): Try[] =>
  last === null
    ? []
    : [true, false].map((isAfter) => ({
        attempt: 0,
        beside: { of: last, isAfter },
      }));

const DRAWN: readonly Try[] = Array.from({ length: TRIES }, (_, attempt) => ({
  attempt,
  beside: null,
}));

/** What is to be stood: a thing made, how its kind stands, and its draws. */
type Wanted = { made: Made; recipe: Recipe; draw: Spots };

/** Every place `wanted` is tried in, walls before the middle of the floor. */
function* placesOf(
  whose: Setting,
  { made, recipe, draw }: Wanted,
  last: Berth | null,
): Generator<Berthed | null> {
  if (last?.isMidway !== true) {
    for (const at of [...besides(last), ...DRAWN]) {
      yield stood(whose, made, recipe.cornered === true, draw, at);
    }
  }
  if (recipe.islanded !== true) return;
  // One way across the room for all of its middle, by its own word.
  const across = whose.grain % 2;
  for (const wall of [across, across + 2]) {
    yield stoodMidway(made, wall, true);
    yield stoodMidway(made, wall, false);
  }
}

/** A room being stood: its zones to keep clear, and what each thing in it takes up. */
export type Filling = {
  whose: Setting;
  zones: readonly Bounds[];
  taken: readonly Bounds[];
};

/** The first of `wanted`'s places that is free, or null where none is. */
export function settled(
  { whose, zones, taken }: Filling,
  wanted: Wanted,
  last: Berth | null,
): Berthed | null {
  for (const placed of placesOf(whose, wanted, last)) {
    if (placed === null) continue;
    const bounds = boundsOf(placed.quads);
    if (
      within(bounds, INSIDE) &&
      placed.quads.every((quad) => isClear(boundsOf([quad]), zones)) &&
      !taken.some(
        (other) => overlap(bounds, other, APART) || crowds(bounds, other),
      )
    ) {
      return placed;
    }
  }
  return null;
}
