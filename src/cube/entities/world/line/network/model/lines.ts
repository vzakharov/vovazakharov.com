/**
 * Which region borders of the metro's floor carry a line. The borders of its
 * 64-room regions make a lattice, a corner wherever four of them meet, and a
 * line is a walk from corner to corner. Lines are laid a town at a time, a
 * square of `TOWN` by `TOWN` regions, from the town's own dice and the four
 * places its sides are crossed at, which are rolled for the sides: so no town
 * need look into another.
 *
 * **A border carries one line at most, and lines never cross**: where two come
 * to one corner, each turns away from the other. Where a line crosses a side of
 * its town it goes straight, so the next town's half of it is known to begin
 * the same way.
 */
import { mulberry32, type Random } from '@/kernel/shared/lib/mulberry32';

import {
  type Border,
  borderBetween,
  type Corner,
  cornerAt,
  EAST,
  lengthBetween,
  NORTH,
  placeOfCorner,
  SOUTH,
  type Spot,
  TOWN,
  type Way,
  WAY_BACK,
  WEST,
} from '../../grid';
import { type IsEnd, Laying, NO_CORNERS } from './laying';

/** A line of a town's: its corners in turn, each a border from the last. */
export type Line = {
  corners: readonly Corner[];
  /** Which of them, by their places in `corners`, have a station. */
  stops: ReadonlySet<number>;
};

/** A line at one of its corners, `nthCorner` of them. */
export type Pass = { line: Line; nthCorner: number };

type Passing = {
  /** The line along each border that carries one, `nthCorner` the one it comes from there. */
  along: ReadonlyMap<Border, Pass>;
  /** The lines at each corner that has any. */
  at: ReadonlyMap<Corner, readonly Pass[]>;
};

/** The corner a town's two lines that go on into the next towns meet at. */
type WithHub = { hub: Corner };

/** How many of a town's lines go on into the next towns. */
export const THROUGH_LINES = 2;

export type Town = Passing &
  WithHub & {
    /** Those two first, the one from the west before the one from the east. */
    lines: readonly Line[];
  };

/** Lines are laid until no corner is over this many borders from one. */
const FARTHEST = 1;
/** After so many lines of its own that came to nothing, a town has all it will have. */
const MISSES = 40;
/** What a line of a town's own is held to. */
const OWN = {
  /** Its legs each way, at the most. */
  legs: 4,
  /** How many borders off a leg's end is, at the least and at the most. */
  leg: [3, 8],
  /** Its corners, at the least. */
  corners: 7,
  /** The corners of a way on to another line near ahead, at the most. */
  home: 5,
  /** How much of a leg is along its heading, at the least. */
  ahead: 0.7,
} as const;
/** How far from a town's sides the corner is where its two through lines meet. */
const HUB = [6, 10] as const;
/** How far from the ends of a town's side a line may cross it. */
const GATE = [3, TOWN - 3] as const;
/** How many borders apart stations are at the least, but where lines meet. */
const APART = 2;

const drawnFrom = (
  random: Random,
  [least, most]: readonly [number, number],
): number => least + Math.floor(random() * (most - least + 1));

/** How far down a town's side from its north or west end lines cross it, by the side's own word. */
export const gateBy = (word: number): number =>
  drawnFrom(mulberry32(word), GATE);

/** A heading, one long, whichever way: found without a sine, which machines round each their own way. */
function headingFrom(random: Random): Spot {
  for (;;) {
    const [x, y] = [random() * 2 - 1, random() * 2 - 1];
    const long = lengthBetween([0, 0], [x, y]);
    if (long > 0.1 && long <= 1) return [x / long, y / long];
  }
}

/** How far down each of its sides lines cross into a town. */
export type Gates = Record<'west' | 'east' | 'north' | 'south', number>;

/** An end at `corner`, come to by `by`. */
const endAt =
  (corner: Corner, by: Way): IsEnd =>
  (at, way) =>
    at === corner && way === by;

/**
 * The two lines that go on into the next towns: they come to the hub from west
 * and east and turn there, one north and one south. Gives the hub, or null where
 * the first of them leaves the second no way.
 */
function throughLines(
  laying: Laying,
  gates: Gates,
  random: Random,
): Corner | null {
  const corners = {
    [WEST]: cornerAt(0, gates.west),
    [EAST]: cornerAt(TOWN, gates.east),
    [NORTH]: cornerAt(gates.north, 0),
    [SOUTH]: cornerAt(gates.south, TOWN),
  };
  const hub = cornerAt(drawnFrom(random, HUB), drawnFrom(random, HUB));
  const upright = random() < 0.5 ? NORTH : SOUTH;
  for (const [side, turn] of [
    [WEST, upright],
    [EAST, WAY_BACK[upright]],
  ] as const) {
    const ahead = WAY_BACK[side];
    const into = laying.route(
      corners[side],
      endAt(hub, ahead),
      NO_CORNERS,
      ahead,
    );
    const on =
      into &&
      laying.route(hub, endAt(corners[turn], turn), new Set(into), turn);
    if (into === null || on === null) return null;
    laying.keep([...into, ...on.slice(1)]);
  }
  return hub;
}

const pickedBy = (random: Random, corners: readonly Corner[]): Corner => {
  const picked = corners[Math.floor(random() * corners.length)];
  if (picked === undefined) throw new RangeError('No corners to pick among');
  return picked;
};

/** How much of the way from one corner to another is along `heading`, 1 being all of it. */
function aheadBy(
  [east, south]: Spot,
  [from, to]: readonly [Corner, Corner],
): number {
  const [a, b] = [placeOfCorner(from), placeOfCorner(to)];
  const on = (b[0] - a[0]) * east + (b[1] - a[1]) * south;
  return on / lengthBetween(a, b);
}

/** A line of a town's own as it is being laid: its corners so far, gone on with from the last. */
type Path = readonly [Corner, ...Corner[]];
const endOfPath = (path: Path): Corner => path.at(-1) ?? path[0];
const gone = (path: Path, on: readonly Corner[]): Path => [
  ...path,
  ...on.slice(1),
];

/** An end at any line laid. */
const isHomeOf =
  (laying: Laying) =>
  (corner: Corner): boolean =>
    laying.isMet(corner);

const turnedRound = (path: Path): Path => {
  const [last = path[0], ...rest] = path.toReversed();
  return [last, ...rest];
};

/** `path` gone on with by a leg along `heading`, as it was where the way there is taken; null where no corner is free that way. */
function legOn(
  laying: Laying,
  path: Path,
  heading: Spot,
  random: Random,
): Path | null {
  const last = endOfPath(path);
  const [lastX, lastY] = placeOfCorner(last);
  const next = laying.far(path).filter(([corner, borders]) => {
    const [x, y] = placeOfCorner(corner);
    const away = Math.abs(x - lastX) + Math.abs(y - lastY);
    const isLeg = away >= OWN.leg[0] && away <= OWN.leg[1];
    const isAhead = aheadBy(heading, [last, corner]) > OWN.ahead;
    return borders > FARTHEST && isLeg && isAhead;
  });
  if (next.length === 0) return null;
  const widest = Math.max(...next.map(([, borders]) => borders));
  const goal = pickedBy(
    random,
    next.filter(([, borders]) => borders === widest).map(([corner]) => corner),
  );
  const on = laying.route(last, (at) => at === goal, new Set(path));
  return on === null ? path : gone(path, on);
}

/** `path` gone on with along `heading` leg by leg, to another line where one is near ahead by then, and to an end in the open where none is. */
function halfLine(
  laying: Laying,
  path: Path,
  heading: Spot,
  random: Random,
): Path {
  let half = path;
  for (let leg = 0; leg < OWN.legs; leg += 1) {
    const on = legOn(laying, half, heading, random);
    if (on === null) break;
    half = on;
  }
  const last = endOfPath(half);
  const home = laying.route(last, isHomeOf(laying), new Set(half));
  const end = home?.at(-1);
  const isNear = home !== null && home.length <= OWN.home;
  return isNear && end !== undefined && aheadBy(heading, [last, end]) > 0
    ? gone(half, home)
    : half;
}

/**
 * A line of a town's own, from a corner about as far from any other as there
 * is, one way and then the other, its legs never turning back on its heading,
 * and joined to another line at one end at the least; null where it finds no way
 * to one, or comes out too short.
 */
function ownLine(laying: Laying, random: Random): Path | null {
  const isHome = isHomeOf(laying);
  const far = laying.far();
  const most = Math.max(...far.map(([, borders]) => borders));
  const start = pickedBy(
    random,
    far
      .filter(([, borders]) => borders > FARTHEST && borders >= most - 1)
      .map(([corner]) => corner),
  );
  const [east, south] = headingFrom(random);
  const there = halfLine(laying, [start], [east, south], random);
  const path = halfLine(laying, turnedRound(there), [-east, -south], random);
  const last = endOfPath(path);
  const isJoined = isHome(path[0]) || isHome(last);
  const home = isJoined ? [] : laying.route(last, isHome, new Set(path));
  if (home === null) return null;
  const line = gone(path, home);
  return line.length < OWN.corners ? null : line;
}

/** A town's lines by where they go. */
function passing(lines: readonly Line[]): Passing {
  const along = new Map<Border, Pass>();
  const at = new Map<Corner, Pass[]>();
  for (const line of lines) {
    for (const [nth, corner] of line.corners.entries()) {
      const pass = { line, nthCorner: nth };
      at.set(corner, [...(at.get(corner) ?? []), pass]);
      const next = line.corners[nth + 1];
      if (next !== undefined) along.set(borderBetween(corner, next), pass);
    }
  }
  return { along, at };
}

/**
 * Where a line has stations: at its ends, a town's side among them, where it
 * meets another, and between those no nearer than `APART` borders to the next.
 */
function stopsOf(
  corners: readonly Corner[],
  isShared: (corner: Corner) => boolean,
): Set<number> {
  const stops = new Set(
    [...corners.keys()].filter(
      (nth) =>
        nth === 0 || nth === corners.length - 1 || isShared(corners[nth] ?? -1),
    ),
  );
  for (const nth of corners.keys()) {
    const around = Array.from(
      { length: 2 * APART - 1 },
      (_, by) => nth + by - APART + 1,
    );
    if (!around.some((one) => stops.has(one))) stops.add(nth);
  }
  return stops;
}

/** A town with its two through lines alone, rolled for until there is a way for both. */
function begun(gates: Gates, random: Random): WithHub & { laying: Laying } {
  for (;;) {
    const laying = new Laying(random);
    const hub = throughLines(laying, gates, random);
    if (hub !== null) return { laying, hub };
  }
}

/** The town laid by the dice of `word`, its sides crossed at `gates`. */
export function townBy(word: number, gates: Gates): Town {
  const random = mulberry32(word);
  const { laying, hub } = begun(gates, random);
  for (let missed = 0; missed < MISSES; ) {
    if (laying.far().every(([, borders]) => borders <= FARTHEST)) break;
    const line = ownLine(laying, random);
    if (line === null) missed += 1;
    else laying.keep(line);
  }
  const shared = new Set<Corner>();
  const seen = new Set<Corner>();
  for (const corner of laying.lines.flat()) {
    (seen.has(corner) ? shared : seen).add(corner);
  }
  const lines = laying.lines.map((corners) => ({
    corners,
    stops: stopsOf(corners, (corner) => shared.has(corner)),
  }));
  return { lines, hub, ...passing(lines) };
}
