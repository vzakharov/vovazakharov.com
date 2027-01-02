import { pick } from '@/kernel/shared/lib/collections';
import type { Named, Seeded } from '@/kernel/shared/typings';

import type { Placed } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  circledBy,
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
  THROUGH_LINES,
  TOWN,
  type Town,
  type Towns,
  type WithTrack,
} from '../../line';
import { type Between, crossroadsOf, frameOf } from './frame';
import {
  type AfterDie,
  isSamePlace,
  namesOn,
  type StopKind,
  type StopNumber,
} from './names';

/** How many colours lines are drawn in: those that go on from town to town, a town's own, and circle lines. */
const INKS = { through: 4, own: 6, circle: 2 } as const;
const FIRST_CIRCLE = INKS.through + INKS.own;
export const LINE_INKS = FIRST_CIRCLE + INKS.circle;

/** Whether a colour is a circle line's. */
export const isCircleInk = (inkNumber: number): boolean =>
  inkNumber >= FIRST_CIRCLE;

/** A line's colour, of `LINE_INKS` of them. */
export type WithInk = { inkNumber: number };

/** A region's border a line runs along. */
type Stretch = WithInk & Between;

/** A station on a map. */
export type Charted = Named & Placed<Crossroads>;

/** A way a line goes on from a station, by the name of the one it ends at, or, on a circle line, of the next one. */
export type Way = Named & WithInk & WithTrack;

/** Whether it is of the line a map is for, or only about it. */
export type OfLine = { isOfLine: boolean };

/** How long a ride by train is. */
export type WithMinutes = { minutes: number };

/** A ride on a line from one station to the next, and the place halfway, which is a crossroads or the middle of a border. */
type Ride = WithMinutes & { halfway: Spot };

/** What the map at a platform shows, from its one corner to the other: its own line from end to end, its rides in turn, and what there is of others about that. */
export type Chart = Between & {
  rides: readonly Ride[];
  legs: ReadonlyArray<Stretch & OfLine>;
  stops: ReadonlyArray<Charted & OfLine>;
};

/** Where one line stops at a station: the ways it goes on, and the map of it. */
export type Platform = { onward: readonly Way[]; chart: Chart };

/**
 * A station as its own walls tell of it: its name, the word its look is rolled
 * from, and its platforms, a line having one.
 */
export type Stop = Charted & Seeded & { platforms: readonly Platform[] };

export type WithStation = { station: Stop };

/** What a station's walls tell of it by: a word of its crossroads' own, what its name's second word falls by, and where its lines go on. */
type StopDice = {
  wordOf: (at: Crossroads) => number;
  afterDie: AfterDie;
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
  return passing.every((pass) => isEndOf(pass)) ? 'end' : 'plain';
}

/**
 * How many minutes a train takes from one crossroads to the next, its stop at
 * the station it comes to among them: by the crossroads and not by the track,
 * which takes far longer to lay than a map.
 */
const BORDER_MINUTES = 1;

/** The colour of a circle line by the place it goes round, two that meet being one such place apart either way. */
const circleInk = ([x]: Spot): number => FIRST_CIRCLE + (x % INKS.circle);

/** How many sides of a town lines cross, each at one gate. */
const TOWN_SIDES = 4;

/** Which side of its town a corner is on, a corner of two sides having no gate. */
function sideOf(corner: Corner): number {
  const [x, y] = placeOfCorner(corner);
  return [x === 0, y === 0, x === TOWN, y === TOWN].indexOf(true);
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
  for (const [nth, line] of lines.slice(THROUGH_LINES).entries()) {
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

export function charts(
  towns: Towns,
  { wordOf, afterDie, headingsAt }: StopDice,
): Charts {
  const inks = memo<ReadonlyMap<Line, number>>(2 ** 6);
  const stops = memo<Stop | null>(2 ** 6);
  /** How many crossroads a side of the floor has. */
  const across = towns.towns * TOWN + 1;
  const { nameOf, numberedBy } = namesOn(
    {
      plain: across ** 2,
      hub: towns.towns ** 2,
      gate: towns.towns ** 2 * TOWN_SIDES,
    },
    afterDie,
  );

  /** What a station goes by: its crossroads, but for the one hub a town has, and the one gate each side of it has, wherever those are. */
  function numberedAt(halt: Halt, by: Crossroads): StopNumber {
    const [tx, ty] = halt.at;
    const nthTown = ty * towns.towns + tx;
    const kind = kindOf(halt);
    if (kind === 'hub') return { kind, number: nthTown };
    if (kind === 'gate')
      return { kind, number: nthTown * TOWN_SIDES + sideOf(halt.on) };
    return { kind, number: by[1] * across + by[0] };
  }

  const chartedAt = (at: Crossroads): Charted | null => {
    const halt = haltBy(towns, at);
    return halt && { at, name: nameOf(numberedAt(halt, at)) };
  };

  /** Where a station of that number is, if there is one. */
  function placeOf({ kind, number }: StopNumber): Crossroads | null {
    if (kind === 'plain' || kind === 'end')
      return [number % across, Math.floor(number / across)];
    const nthTown = kind === 'hub' ? number : Math.floor(number / TOWN_SIDES);
    const at = [
      nthTown % towns.towns,
      Math.floor(nthTown / towns.towns),
    ] as const satisfies Spot;
    const town = towns.townAt(at);
    const on =
      kind === 'hub'
        ? town.hub
        : [...town.at.keys()].find(
            (corner) =>
              !isInTown(corner) && sideOf(corner) === number % TOWN_SIDES,
          );
    return on === undefined ? null : crossroadsIn(at, on);
  }

  /** The station of that number, null where there is none. */
  function chartedBy(numbered: StopNumber): Charted | null {
    const at = placeOf(numbered);
    const halt = at && haltBy(towns, at);
    if (at === null || halt === null) return null;
    // A hub or a gate goes by another number than its crossroads', and a gate by
    // that of one of the two towns it is between.
    const there = numberedAt(halt, at);
    return isSamePlace(there, numbered) ? { at, name: nameOf(there) } : null;
  }

  function stretchBy(from: Crossroads, isUpright: boolean): Stretch | null {
    const leg = legBy(towns, from, isUpright);
    if (leg === null) return null;
    const { at, town, line, nthCorner } = leg;
    const own = inks(at.join('/'), () => ownInks(town)).get(line);
    const [i, j] = from;
    const inkNumber = (): number => {
      if (own !== undefined) return INKS.through + own;
      const middle = circledBy(towns, leg);
      return middle === null
        ? throughInk(line, nthCorner, town, at)
        : circleInk(middle);
    };
    return {
      from,
      to: isUpright ? [i, j + 1] : [i + 1, j],
      inkNumber: inkNumber(),
    };
  }

  /** The rides of the line that goes by `along`, one crossroads after another. */
  function ridesOf(along: readonly Crossroads[]): Ride[] {
    const stopping = along.flatMap((at, nth) =>
      haltBy(towns, at) === null ? [] : [nth],
    );
    return stopping.slice(1).flatMap((to, nth) => {
      const from = stopping[nth] ?? to;
      const middle = (from + to) / 2;
      const [one, other] = [
        along[Math.floor(middle)],
        along[Math.ceil(middle)],
      ];
      if (one === undefined || other === undefined) return [];
      const halfway: Spot = [(one[0] + other[0]) / 2, (one[1] + other[1]) / 2];
      return [{ minutes: (to - from) * BORDER_MINUTES, halfway }];
    });
  }

  /** The map of that line. */
  function chartOf(along: readonly Crossroads[]): Chart {
    const own = new Set(along.map((at) => at.join('/')));
    const ownLegs = new Set(
      along.flatMap((at, nth) => {
        const next = along[nth + 1];
        return next === undefined ? [] : [stretchBetween(at, next).join('/')];
      }),
    );
    const frame = frameOf(along);
    const about = crossroadsOf(frame, across);
    return {
      ...frame,
      rides: ridesOf(along),
      legs: about.flatMap((from) =>
        [false, true].flatMap((isUpright) => {
          const leg = stretchBy(from, isUpright);
          const isOfLine = ownLegs.has([from, isUpright].join('/'));
          return leg === null ? [] : [{ ...leg, isOfLine }];
        }),
      ),
      stops: about.flatMap((at) => {
        const stop = chartedAt(at);
        return stop === null
          ? []
          : [{ ...stop, isOfLine: own.has(at.join('/')) }];
      }),
    };
  }

  const platformsAt = (at: Crossroads): Platform[] =>
    headingsAt(at).map((ways) => {
      const [one, other] = ways;
      // Either way round a circle line is the whole of it.
      const before = one === undefined || one.isCircle ? [] : one.past;
      const after = one?.isCircle === true ? one : other;
      return {
        onward: ways.map(({ by, to, track }) => {
          const [end, leg] = [
            chartedAt(to),
            stretchBy(...stretchBetween(at, by)),
          ];
          if (end === null || leg === null)
            throw new Error('A line ends at no station');
          return { ...pick(end, 'name'), ...pick(leg, 'inkNumber'), track };
        }),
        chart: chartOf([...before.toReversed(), at, ...(after?.past ?? [])]),
      };
    });

  function stopBy(at: Crossroads): Stop | null {
    const own = chartedAt(at);
    if (own === null) return null;
    return { ...own, seed: wordOf(at), platforms: platformsAt(at) };
  }

  function* chartedOf(
    named: readonly StopNumber[],
  ): Generator<Charted | null, void> {
    for (const numbered of named) yield chartedBy(numbered);
  }

  function* stationsNamed(
    start: string,
  ): Generator<Iterable<Charted | null>, void> {
    for (const named of numberedBy(start)) yield chartedOf(named);
  }

  return {
    stopAt: (at) => stops(at.join('/'), () => stopBy(at)),
    stationsNamed,
  };
}
