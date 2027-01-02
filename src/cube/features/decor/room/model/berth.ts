import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import {
  dot,
  type Quad,
  type Setting,
  times,
  type Vec3,
  type WallMounted,
  type WithQuads,
} from '@/cube/entities/world';

import {
  againstWall,
  type Bounds,
  boundsOf,
  carriedQuads,
  clearZones,
  crowds,
  HUNG,
  INSIDE,
  isClear,
  overlap,
  WALKWAY,
  within,
} from '../../place';
import type { Recipe } from '../../tools';
import { type AtWall, isSlanted, type Stretch, stretchesIn } from './stretch';

/** How near two things may stand. */
const APART = 0.004;

/** How many places a thing is tried in before the room goes without it. */
const TRIES = 6;

/** How far off its wall a thing stands. */
type OffWall = { off: number };

/** A thing in its own frame, where its wall is behind it, and which way it looks there. */
type Looking = WithQuads & { looksTo: Vec3 };

/** One thing made in its own frame: as a wall behind it leaves it seen, and from all round. */
export type Made = Looking & OffWall & { round: Quad[] };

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
type Backed = AtWall & {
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

/** Where the front of a thing is: `facing` the way it looks, and `at` as far out that way, from the middle it was made about, as any of it reaches. */
export type Fronted = { front: WallMounted };

/** One thing where it was stood. */
export type Berthed = Berth & Fronted & WithQuads;

/** Which place a thing is tried in: the last of its row's other side, or the draw's own. */
type Try = { attempt: number; beside: { of: Berth; isAfter: boolean } | null };

/** Where a thing `wide` across starts, the next of its row to `beside`. */
const placeBeside = (
  { of, isAfter }: NonNullable<Try['beside']>,
  wide: number,
): number => (isAfter ? of.lastAt + ROW_GAP : of.firstAt - ROW_GAP - wide);

/** Where a thing is carried to. */
type At = Backed & OffWall;

/** Quads in their own frame, and all they take up there. */
type Sized = Looking & { own: Bounds };

const sized = (quads: Quad[], looks: Vec3): Sized => ({
  quads,
  looksTo: looks,
  own: boundsOf(quads),
});

/** What of `quads` is as high as a wall's boards takes up, null where none is. */
function raised(quads: readonly Quad[]): Bounds | null {
  const high = quads.filter((quad) => {
    const { least, most } = boundsOf([quad]);
    return most[1] > HUNG.from + 1e-9 && least[1] < HUNG.to - 1e-9;
  });
  return high.length === 0 ? null : boundsOf(high);
}

/** `quads` carried to where they start along `wall`, `off` it. */
function berthed({ quads, looksTo, own }: Sized, { off, ...at }: At): Berthed {
  const { wall, firstAt } = at;
  const { point, direction } = againstWall(
    wall,
    firstAt - own.least[0],
    WALL_HALF + off - own.least[2],
  );
  const reaches = quads.flatMap(({ corners }) =>
    corners.map((corner) => dot(corner, looksTo)),
  );
  const [u, , v] = point(times(looksTo, Math.max(...reaches)));
  const [east, , south] = direction(looksTo);
  return {
    ...at,
    lastAt: firstAt + own.most[0] - own.least[0],
    front: { at: { u, v }, facing: { u: east, v: south } },
    quads: carriedQuads(quads, point, direction),
  };
}

/** A thing to stand against a wall, measured once for every place it is tried in. */
type Standing = Sized & OffWall & { high: Bounds | null };

/** `made` stood against one of `stretches` where `at` puts it, or null where it cannot go. */
function stood(
  stretches: readonly Stretch[],
  { quads, looksTo, own, high, off }: Standing,
  cornered: boolean,
  { spot }: Spots,
  { attempt: t, beside }: Try,
): Berthed | null {
  const { side: sided, along: share, end } = spot.at({ t });
  const stretch =
    beside === null
      ? stretches[Math.floor(sided * stretches.length)]
      : stretches.find(({ wall }) => wall === beside.of.wall);
  if (stretch === undefined) return null;
  const { wall, isCorner, hasBoards } = stretch;
  const wide = own.most[0] - own.least[0];
  const [from, to] = [stretch.from, stretch.to - wide];
  // Whatever of it is as high as the wall's boards stays out of their third.
  const hung = hasBoards ? high : null;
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
      ...(isCorner[0] ? [runs.at(0)?.[0]] : []),
      ...(isCorner[1] ? [runs.at(-1)?.[1]] : []),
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
  return berthed(
    { quads, looksTo, own },
    { wall, off, firstAt: start, isMidway: false },
  );
}

/**
 * `round` in the middle of the floor, its back to that of whatever faces the
 * other way there, on one side of the aisle through the room's very middle.
 */
function stoodMidway(
  round: Sized,
  wall: number,
  isAfter: boolean,
): Berthed | null {
  const { least, most } = round.own;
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

/** A room being stood: its zones to keep clear, its walls to stand things against, and what each thing in it takes up. */
type Filling = {
  whose: Setting;
  zones: readonly Bounds[];
  stretches: readonly Stretch[];
  taken: readonly Bounds[];
  /** Whether things may stand aslant in it. */
  isAslant: boolean;
};

/** `setting`'s room with nothing stood in it but what is `taken`. */
export const filling = (
  setting: Setting,
  taken: readonly Bounds[],
): Filling => ({
  whose: setting,
  zones: clearZones(setting),
  stretches: stretchesIn(setting),
  taken,
  isAslant: isSlanted(setting),
});

/** What is to be stood: a thing made, how its kind stands, and its draws. */
type Wanted = { made: Made; recipe: Recipe; draw: Spots };

/** Every place `wanted` is tried in, walls before the middle of the floor. */
function* placesOf(
  { whose, stretches }: Filling,
  { made, recipe, draw }: Wanted,
  last: Berth | null,
): Generator<Berthed | null> {
  if (last?.isMidway !== true) {
    const { quads, looksTo, off } = made;
    const standing = { ...sized(quads, looksTo), high: raised(quads), off };
    for (const at of [...besides(last), ...DRAWN]) {
      yield stood(stretches, standing, recipe.cornered === true, draw, at);
    }
  }
  if (recipe.islanded !== true) return;
  const round = sized(made.round, made.looksTo);
  // One way across the room for all of its middle, by its own word.
  const across = whose.grain % 2;
  for (const wall of [across, across + 2]) {
    yield stoodMidway(round, wall, true);
    yield stoodMidway(round, wall, false);
  }
}

/** The first of `wanted`'s places that is free, or null where none is. */
export function settled(
  room: Filling,
  wanted: Wanted,
  last: Berth | null,
): Berthed | null {
  const { zones, taken, isAslant } = room;
  for (const placed of placesOf(room, wanted, last)) {
    if (placed === null) continue;
    const bounds = boundsOf(placed.quads, isAslant);
    // Quad by quad last, which takes the longest.
    if (
      within(bounds, INSIDE) &&
      !taken.some(
        (other) => overlap(bounds, other, APART) || crowds(bounds, other),
      ) &&
      (isClear(bounds, zones) ||
        placed.quads.every((quad) =>
          isClear(boundsOf([quad], isAslant), zones),
        ))
    ) {
      return placed;
    }
  }
  return null;
}
