import { pick } from '@/kernel/shared/lib/collections';
import type { Named, Seeded } from '@/kernel/shared/typings';

import type { Placed } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  type Bound,
  type Corner,
  type Crossroads,
  crossroadsIn,
  type Halt,
  haltBy,
  type HeadingsAt,
  isInTown,
  legBy,
  type Line,
  type Pass,
  placeOfCorner,
  type Spot,
  stretchBetween,
  TOWN,
  type Town,
  type Towns,
  type WithTrack,
} from '../../line';
import { kindTold, namesOn, type Ranked, type StopKind } from './names';

/** How many colours lines are drawn in: those that go on from town to town, and a town's own. */
const INKS = { through: 4, own: 6 } as const;
export const LINE_INKS = INKS.through + INKS.own;

/** How far a station's map goes, in crossroads to either side of it. */
export const CHARTED = { east: 3, south: 2 } as const;

/** A line's colour, of `LINE_INKS` of them. */
export type WithInk = { inkNumber: number };

/** A region's border a line runs along. */
type Stretch = WithInk & Bound & { from: Crossroads };

/** A station on a map. */
export type Charted = Named & Placed<Crossroads>;

/** The next station along a line, by its name, and the line's colour. */
export type Next = Named & WithInk;

/** A way a line goes on from a station. */
export type Way = Next & WithTrack;

/**
 * A station as its own walls tell of it: its name, the word its look is rolled
 * from, the lines and stations about it, its own among them, and the ways on
 * from each of its platforms, a line having one.
 */
export type Stop = Charted &
  Seeded & {
    legs: readonly Stretch[];
    stops: readonly Charted[];
    platforms: ReadonlyArray<readonly Way[]>;
  };

export type WithStation = { station: Stop };

/** What a station's walls tell of it by: a word of its crossroads' own, and where its lines go on. */
type StopDice = {
  wordOf: (at: Crossroads) => number;
  headingsAt: HeadingsAt;
};

/** What finds a station by its name. */
export type WithNamed = {
  /**
   * The stations whose own words start with `start`, in lower case, a word at a
   * time: each of those that share it, and null for every one looked for on the
   * way that is not there. The words come in no order anyone would see, and
   * nothing is looked at before it is asked for.
   */
  stationsNamed: (start: string) => Iterable<Iterable<Charted | null>>;
};

/** The stations of the floor, each told from the towns its map goes into. */
type Charts = WithNamed & { stopAt: (at: Crossroads) => Stop | null };

const isEndOf = ({ line, nthCorner }: Pass): boolean =>
  nthCorner === 0 || nthCorner === line.corners.length - 1;

function kindOf({ town, on, passing }: Halt): StopKind {
  if (on === town.hub) return 'hub';
  if (!isInTown(on)) return 'gate';
  const [only, ...others] = passing;
  const isEnd = only !== undefined && others.length === 0 && isEndOf(only);
  return isEnd ? 'end' : 'plain';
}

/**
 * The colour a through line has from one town's hub to the next's, by the side
 * of a town it crosses between them: the sides are numbered along the floor, so
 * both towns name one colour, and a town's four are all different.
 */
function throughInk(
  { corners }: Line,
  nthCorner: number,
  { hub }: Town,
  [tx, ty]: Spot,
): number {
  const isBefore = nthCorner < corners.indexOf(hub);
  const [x, y] = placeOfCorner(corners.at(isBefore ? 0 : -1) ?? hub);
  const isAcross = x === 0 || x === TOWN;
  const side = isAcross ? tx + x / TOWN : ty + y / TOWN;
  return (isAcross ? 0 : 2) + (side % 2);
}

/** The colours of a town's own lines, none the same as one it meets while there are enough. */
function ownInks({ lines }: Town): ReadonlyMap<Line, number> {
  const inks = new Map<Line, number>();
  for (const [nth, line] of lines.slice(2).entries()) {
    const corners = new Set(line.corners);
    const met = new Set(
      [...inks]
        .filter(([other]) =>
          other.corners.some((corner) => corners.has(corner)),
        )
        .map(([, ink]) => ink),
    );
    const all = Array.from(
      { length: INKS.own },
      (_, by) => (nth + by) % INKS.own,
    );
    inks.set(line, all.find((ink) => !met.has(ink)) ?? nth % INKS.own);
  }
  return inks;
}

export function charts(towns: Towns, { wordOf, headingsAt }: StopDice): Charts {
  const inks = memo<ReadonlyMap<Line, number>>(2 ** 6);
  const stops = memo<Stop | null>(2 ** 6);
  const ranks = memo<ReadonlyMap<Corner, Ranked>>(2 ** 6);
  const { nameOf, rankedBy } = namesOn(towns.towns ** 2);

  /** The stations told from the town at `at`, by their corners, where each comes among those of its kind. */
  const ranksIn = (at: Spot): ReadonlyMap<Corner, Ranked> =>
    ranks(at.join('/'), () => {
      const [tx, ty] = at;
      const counts = new Map<StopKind, number>();
      const ranked = new Map<Corner, Ranked>();
      const corners = [...towns.townAt(at).at.keys()];
      for (const corner of corners.toSorted((a, b) => a - b)) {
        const halt = haltBy(towns, crossroadsIn(at, corner));
        // Of the two towns a gate is between, one alone tells of it.
        if (halt?.at[0] !== tx || halt.at[1] !== ty) continue;
        const own = kindOf(halt);
        const kind = kindTold(own, counts.get(own) ?? 0);
        const inTown = counts.get(kind) ?? 0;
        counts.set(kind, inTown + 1);
        ranked.set(corner, { kind, inTown, town: ty * towns.towns + tx });
      }
      return ranked;
    });

  const chartedAt = (at: Crossroads): Charted | null => {
    const halt = haltBy(towns, at);
    const ranked = halt && ranksIn(halt.at).get(halt.on);
    return ranked ? { at, name: nameOf(ranked) } : null;
  };

  /** The station that comes there, null where its town has fewer of its kind. */
  function chartedBy(ranked: Ranked): Charted | null {
    const { kind, town, inTown } = ranked;
    const at = [
      town % towns.towns,
      Math.floor(town / towns.towns),
    ] as const satisfies Spot;
    for (const [corner, one] of ranksIn(at)) {
      if (one.kind === kind && one.inTown === inTown)
        return { at: crossroadsIn(at, corner), name: nameOf(ranked) };
    }
    return null;
  }

  function stretchBy(from: Crossroads, isUpright: boolean): Stretch | null {
    const leg = legBy(towns, from, isUpright);
    if (leg === null) return null;
    const { at, town, line, nthCorner } = leg;
    const own = inks(at.join('/'), () => ownInks(town)).get(line);
    const [i, j] = from;
    return {
      from,
      to: isUpright ? [i, j + 1] : [i + 1, j],
      inkNumber:
        own === undefined
          ? throughInk(line, nthCorner, town, at)
          : INKS.through + own,
    };
  }

  const platformsAt = (at: Crossroads): Stop['platforms'] =>
    headingsAt(at).map((ways) =>
      ways.map(({ by, to, track }) => {
        const [next, leg] = [
          chartedAt(to),
          stretchBy(...stretchBetween(at, by)),
        ];
        if (next === null || leg === null)
          throw new Error('A line goes on to no station');
        return { ...pick(next, 'name'), ...pick(leg, 'inkNumber'), track };
      }),
    );

  function stopBy(at: Crossroads): Stop | null {
    const own = chartedAt(at);
    if (own === null) return null;
    const [i, j] = at;
    const about = Array.from({ length: 2 * CHARTED.south + 2 }, (_, south) =>
      Array.from(
        { length: 2 * CHARTED.east + 2 },
        (_east, east): Crossroads => [
          i + east - CHARTED.east - 1,
          j + south - CHARTED.south - 1,
        ],
      ),
    ).flat();
    return {
      ...own,
      seed: wordOf(at),
      legs: about.flatMap((from) =>
        [false, true].flatMap((isUpright) => stretchBy(from, isUpright) ?? []),
      ),
      stops: about.flatMap((to) => chartedAt(to) ?? []),
      platforms: platformsAt(at),
    };
  }

  function* chartedOf(
    named: readonly Ranked[],
  ): Generator<Charted | null, void> {
    for (const ranked of named) yield chartedBy(ranked);
  }

  function* stationsNamed(
    start: string,
  ): Generator<Iterable<Charted | null>, void> {
    for (const named of rankedBy(start)) yield chartedOf(named);
  }

  return {
    stopAt: (at) => stops(at.join('/'), () => stopBy(at)),
    stationsNamed,
  };
}
