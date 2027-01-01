import type { Named } from '@/kernel/shared/typings';

import { CHARTED, type Stop, type WithInk } from '@/cube/entities/world';

/** A point of a map, in the sides of its squares from the station it hangs in, east and south. */
type OnMap = readonly [east: number, south: number];

/** The crossroads a way goes past. */
type Past = { via: OnMap };

/** A line's way past one crossroads: halfway from the last one, round the corner at `via` or straight on, and halfway to the next. */
type Bend = WithInk & Past & { from: OnMap; to: OnMap };

/** A station's mark: `isChange` where lines of two colours meet. */
type Mark = Named & { on: OnMap; isHere: boolean; isChange: boolean };

/** All a station's map shows. */
type StationMap = { bends: readonly Bend[]; stations: readonly Mark[] };

/** The halves of the lines' ways that meet at a crossroads, by their colour. */
type Passing = Past & { halves: Map<number, OnMap[]> };

const isCharted = ([east, south]: OnMap): boolean =>
  Math.abs(east) <= CHARTED.east && Math.abs(south) <= CHARTED.south;

/**
 * The map in `station`: its lines as they go past every crossroads, each turning
 * at its own side of it, so that two that meet are seen to touch and part.
 */
export function stationMap({ at: [i, j], legs, stops }: Stop): StationMap {
  const passing = new Map<string, Passing>();
  for (const { from, to, inkNumber } of legs) {
    const a: OnMap = [from[0] - i, from[1] - j];
    const b: OnMap = [to[0] - i, to[1] - j];
    const half: OnMap = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const via of [a, b]) {
      const key = via.join('/');
      const { halves }: Passing = passing.get(key) ?? {
        via,
        halves: new Map(),
      };
      halves.set(inkNumber, [...(halves.get(inkNumber) ?? []), half]);
      passing.set(key, { via, halves });
    }
  }
  return {
    bends: [...passing.values()].flatMap(({ via, halves }) =>
      [...halves].flatMap(([inkNumber, [from, to, ...more]]) =>
        from === undefined
          ? []
          : [
              { inkNumber, from, via, to: to ?? via },
              ...more.map((half) => ({ inkNumber, from: half, via, to: via })),
            ],
      ),
    ),
    stations: stops.flatMap(({ name, at: [east, south] }) => {
      const on: OnMap = [east - i, south - j];
      if (!isCharted(on)) return [];
      return [
        {
          name,
          on,
          isHere: on.every((by) => by === 0),
          isChange: (passing.get(on.join('/'))?.halves.size ?? 0) > 1,
        },
      ];
    }),
  };
}
