import type { Named } from '@/kernel/shared/typings';

import type {
  Chart,
  OfLine,
  Stop,
  WithInk,
  WithMinutes,
} from '@/cube/entities/world';

/** A point of a map, in its squares from its north-west corner, east and south. */
export type OnMap = readonly [east: number, south: number];

/** The crossroads a way goes past. */
type Past = { via: OnMap };

/** A way past one: halfway from the last one, round the corner at `via` or straight on, and halfway to the next. */
export type Way = Past & { from: OnMap; to: OnMap };

/** A stretch of a line on a map, in its colour. */
type Drawn = WithInk & OfLine;

/** A line's way past one crossroads. */
type Bend = Drawn & Way;

/** How long a ride is, told halfway along it: on a way past a crossroads, or between two, where the way is no longer than its `via`. */
type Timed = Way & WithMinutes;

/** What a mark tells of a station: whether the map hangs there, and whether lines of two colours meet. */
export type Marked = OfLine & { isHere: boolean; isChange: boolean };

/** A station's mark. */
type Mark = Named & Marked & { on: OnMap };

/** All a platform's map shows, on so many squares, the line it is for on top of the others. */
type StationMap = {
  squares: { wide: number; tall: number };
  bends: readonly Bend[];
  rides: readonly Timed[];
  stations: readonly Mark[];
};

/** The halves of one line's ways that meet at a crossroads. */
type Halves = Drawn & { ends: readonly OnMap[] };
type Passing = Past & { halves: ReadonlyMap<number, Halves> };

const ownLast = (one: OfLine, other: OfLine): number =>
  Number(one.isOfLine) - Number(other.isOfLine);

/**
 * The map that is `chart` at a station: its lines as they go past every
 * crossroads, each turning at its own side of it, so that two that meet are seen
 * to touch and part. Stations on its very edge are left out, having no room for
 * a name.
 */
export function stationMap(
  { at }: Stop,
  { from: [west, north], to: [right, bottom], legs, rides, stops }: Chart,
): StationMap {
  const onMap = ([x, y]: readonly [number, number]): OnMap => [
    x - west,
    y - north,
  ];
  const squares = { wide: right - west, tall: bottom - north };
  const passing = new Map<string, Passing>();
  for (const { from, to, inkNumber, isOfLine } of legs) {
    const [a, b] = [onMap(from), onMap(to)];
    const half: OnMap = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const via of [a, b]) {
      const key = via.join('/');
      const halves = passing.get(key)?.halves ?? new Map<number, Halves>();
      const { ends } = halves.get(inkNumber) ?? { ends: [] };
      passing.set(key, {
        via,
        halves: new Map(halves).set(inkNumber, {
          inkNumber,
          isOfLine,
          ends: [...ends, half],
        }),
      });
    }
  }
  const bends = [...passing.values()]
    .flatMap(({ via, halves }) =>
      [...halves.values()].flatMap(({ inkNumber, isOfLine, ends }) => {
        const [from, to = via, ...more] = ends;
        const way = { inkNumber, isOfLine, via };
        return from === undefined
          ? []
          : [
              { ...way, from, to },
              ...more.map((half) => ({ ...way, from: half, to: via })),
            ];
      }),
    )
    .toSorted(ownLast);
  return {
    squares,
    bends,
    rides: rides.map(({ minutes, halfway }) => {
      const via = onMap(halfway);
      const { from = via, to = via } =
        bends.find(
          (bend) =>
            bend.isOfLine && bend.via.every((by, axis) => by === via[axis]),
        ) ?? {};
      return { minutes, from, via, to };
    }),
    stations: stops
      .map(({ name, isOfLine, at: stands }) => {
        const on = onMap(stands);
        return {
          name,
          isOfLine,
          on,
          isHere: stands.every((by, axis) => by === at[axis]),
          isChange: (passing.get(on.join('/'))?.halves.size ?? 0) > 1,
        };
      })
      .filter(
        ({ on: [east, south] }) =>
          east > 0 && south > 0 && east < squares.wide && south < squares.tall,
      )
      .toSorted(ownLast),
  };
}
