import type { Named, Seeded } from '@/kernel/shared/typings';

import type { Placed } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  borderFrom,
  cornerAt,
  type Crossroads,
  type Halt,
  haltBy,
  isInTown,
  type Line,
  type Pass,
  placeOfCorner,
  type Spot,
  TOWN,
  type Town,
  type Towns,
} from '../../line';
import { stationName, type StopKind } from './names';

/** How many colours lines are drawn in: those that go on from town to town, and a town's own. */
const INKS = { through: 4, own: 6 } as const;
export const LINE_INKS = INKS.through + INKS.own;

/** How far a station's map goes, in crossroads to either side of it. */
export const CHARTED = { east: 3, south: 2 } as const;

/** A line's colour, of `LINE_INKS` of them. */
export type WithInk = { inkNumber: number };

/** A region's border a line runs along. */
export type Stretch = WithInk & { from: Crossroads; to: Crossroads };

/** A station on a map. */
export type Charted = Named & Placed<Crossroads>;

/**
 * A station as its own walls tell of it: its name, the word its look is rolled
 * from, and the lines and stations about it, its own among them.
 */
export type Stop = Charted &
  Seeded & { legs: readonly Stretch[]; stops: readonly Charted[] };

/** What tells a station from any other: a word of its crossroads' own. */
type StopDice = { wordOf: (at: Crossroads) => number };

/** The stations of the floor, each told from the towns its map goes into. */
export type Charts = { stopAt: (at: Crossroads) => Stop | null };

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

export function charts(towns: Towns, { wordOf }: StopDice): Charts {
  const inks = memo<ReadonlyMap<Line, number>>(2 ** 6);
  const stops = memo<Stop | null>(2 ** 6);

  const chartedAt = (at: Crossroads): Charted | null => {
    const halt = haltBy(towns, at);
    return halt && { at, name: stationName(at, kindOf(halt), wordOf(at)) };
  };

  function stretchBy([i, j]: Crossroads, isUpright: boolean): Stretch | null {
    const at = [Math.floor(i / TOWN), Math.floor(j / TOWN)] as const;
    if (at.some((on) => on < 0 || on >= towns.towns)) return null;
    const town = towns.townAt(at);
    const corner = cornerAt(i - TOWN * at[0], j - TOWN * at[1]);
    const pass = town.along.get(borderFrom(corner, isUpright));
    if (pass === undefined) return null;
    const { line, nthCorner } = pass;
    const own = inks(at.join('/'), () => ownInks(town)).get(line);
    return {
      from: [i, j],
      to: isUpright ? [i, j + 1] : [i + 1, j],
      inkNumber:
        own === undefined
          ? throughInk(line, nthCorner, town, at)
          : INKS.through + own,
    };
  }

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
    };
  }

  return { stopAt: (at) => stops(at.join('/'), () => stopBy(at)) };
}
