import { pick } from '@/kernel/shared/lib/collections';

import type { Stop, Way, WithInk } from '../../chart';
import type { Room, WallMounted } from '../../room';

/** Which way whoever reads a board on a wall is to go, in the order a board has them. */
const POINTED = ['left', 'ahead', 'back', 'right'] as const;
type Pointed = (typeof POINTED)[number];

/** A line as a board has it: the station it ends at one way, or both it runs between. */
type Line = WithInk & { ends: readonly string[] };

/** A line, and which way it is for a reader. */
export type WayOn = Line & { pointed: Pointed };

/** How far from its track the middle of a platform's own room is at the most, in rooms: one farther off is a hall's. */
const PLATFORM_WITHIN = 2.7;

type Flat = readonly [east: number, south: number];

const between = ([ax, ay]: Flat, [bx, by]: Flat): Flat => [bx - ax, by - ay];

const opposite = ([east, south]: Flat): Flat => [-east, -south];

/** The nearest place to `at` on the track of a platform's `ways`: how far that is and toward where, and which way the track goes on there by which of them. */
function nearestOf(ways: readonly Way[], at: Flat) {
  const places = ways.flatMap((way) =>
    way.track.map((spot, nth) => {
      const toward = between(at, spot);
      const [before, after] = [way.track[nth - 1], way.track[nth + 1]];
      return {
        ways,
        way,
        toward,
        away: Math.hypot(...toward),
        onward: between(before ?? spot, after ?? spot),
      };
    }),
  );
  return places.toSorted((a, b) => a.away - b.away)[0];
}

/** The lines along a platform, by its `ways` on: each by where it ends, in one order at every station it has. */
const linesOf = (ways: readonly Way[]): Line[] =>
  [...Map.groupBy(ways, ({ inkNumber }) => inkNumber)].map(
    ([inkNumber, along]) => ({
      inkNumber,
      ends: along.map(({ name }) => name).toSorted(),
    }),
  );

/**
 * What a board at `mount` in `room` says of the ways on from its station: on a
 * platform, where its own line ends either way along the track; farther from
 * any, in a hall, which lines there are, each toward its platform.
 */
export function waysOn(
  { platforms }: Stop,
  room: Room,
  { facing }: WallMounted,
): WayOn[] {
  const at: Flat = [Number(room.x) + 0.5, Number(room.y) + 0.5];
  const near = platforms
    .flatMap((ways) => nearestOf(ways, at) ?? [])
    .toSorted((a, b) => a.away - b.away);
  const pointedTo = ([east, south]: Flat): Pointed => {
    // A reader faces the wall, the board facing them.
    const right = east * facing.v - south * facing.u;
    const ahead = -(east * facing.u + south * facing.v);
    if (Math.abs(right) >= Math.abs(ahead)) return right > 0 ? 'right' : 'left';
    return ahead > 0 ? 'ahead' : 'back';
  };
  const [own] = near;
  const told =
    own !== undefined && own.away < PLATFORM_WITHIN
      ? own.ways.map((way) => ({
          ends: [way.name],
          ...pick(way, 'inkNumber'),
          pointed: pointedTo(
            way === own.way ? own.onward : opposite(own.onward),
          ),
        }))
      : near.flatMap(({ ways, toward }) =>
          linesOf(ways).map((line) => ({
            ...line,
            pointed: pointedTo(toward),
          })),
        );
  return told.toSorted(
    (a, b) => POINTED.indexOf(a.pointed) - POINTED.indexOf(b.pointed),
  );
}
