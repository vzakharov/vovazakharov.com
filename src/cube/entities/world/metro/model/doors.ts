/**
 * The ways between the metro and the maze round it, one 64-room region at a
 * time, whose rooms are in one piece before the metro takes any. What is left
 * of it is in several, and **each has a door onto the metro**, which is in one
 * piece itself: so nobody is walled in, whatever is taken. The largest piece is
 * the region still. It has a door by every opening the region had where the
 * metro runs now, so that two regions have theirs across the tunnel from each
 * other, and one at each station by it. The others are offcuts, with one door
 * each, and the rooms of those nothing else leads to are backrooms: whoever is
 * in one came over the metro. So are the service passages behind the doors of a
 * tunnel, which the maze leads to by doors of their own.
 */
import type { Centred } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  CELL_SIDE,
  cornerOf,
  type Doorways,
  farRoom,
  mazeWallKey,
  type Region,
  type Regions,
  type Wall,
  wallAt,
} from '../../floor';
import { REGION, type Spot, squaredBetween, type Tracks } from '../../line';
import { type Cell, isRoom } from '../../room';
import {
  type Knocked,
  type Left,
  leftOf,
  type Remnant,
  type Shore,
  type Within,
} from './pieces';
import {
  METRO_FLOOR,
  type MetroRoom,
  metroRoomAt,
  type MetroRooms,
  middleOfWall,
  placeOfMetroRoom,
  TRACK_TAKES_WITHIN,
} from './rooms';
import { servicePassages } from './service';
import { STEPS_AT, STEPS_DOWN, STEPS_RUN } from './steps';

/** How many cells a side of a region of the metro's is. */
const CELLS_ACROSS = REGION / CELL_SIDE;

/** The north-west cell of a region of the metro's. */
const firstCellOf = ({ x, y }: Cell): Cell => ({
  x: x * BigInt(CELLS_ACROSS),
  y: y * BigInt(CELLS_ACROSS),
});

/** How far in rooms a station's middle is at the most from a door of its own. */
const NEAR_STATION = 14;

/** The one of `things` that `away` puts nearest, the first of those as near. */
function nearestBy<T>(
  things: readonly T[],
  away: (thing: T) => number,
): T | null {
  let [best, least]: [T | null, number] = [null, Infinity];
  for (const thing of things) {
    const far = away(thing);
    if (far < least) [best, least] = [thing, far];
  }
  return best;
}

const nearest = <T extends Centred<Spot>>(
  things: readonly T[],
  to: Spot,
): T | null => nearestBy(things, ({ centre }) => squaredBetween(centre, to));

/** How far from the track the steps down behind a door in `onto` would be, squared; a station's has none. */
function clearOf(
  { onto, from, to, isStation }: Shore,
  spotsBy: MetroRooms['spotsBy'],
): number {
  if (isStation) return Infinity;
  const [x, y] = [Number(onto.x), Number(onto.y)];
  const out = (STEPS_DOWN.landing + STEPS_RUN) * (to > from ? 1 : -1);
  const feet = [STEPS_AT, STEPS_AT + STEPS_DOWN.wide].map(
    (along): Spot =>
      onto.across === 'east'
        ? [x + 1 + out, y + along]
        : [x + along, y + 1 + out],
  );
  return Math.min(
    ...spotsBy(to).flatMap((spot) =>
      feet.map((foot) => squaredBetween(spot, foot)),
    ),
  );
}

export type MetroDoors = {
  /** Whether a door is in `wall`, between `room`, one left to the maze, and one of the metro's. */
  isDoorOf: (room: Cell, wall: Wall) => boolean;
  /** Whether `wall`, between two rooms left to the maze, is knocked through. */
  isKnocked: (wall: Wall) => boolean;
  /** Whether `room`, one left to the maze, is a backroom: of a service passage, or one only the metro leads to. */
  isBehind: (room: Cell) => boolean;
};

/** A piece cut off from its region, by the rooms of other regions it still opens to. */
type Offcut = { onward: readonly Cell[] };

/** What the metro does to one region: the doors cut to get out of it, the walls knocked through in it, which offcut each room cut off from it is in, and the service passages. */
type Ways = Knocked & {
  doors: ReadonlySet<string>;
  offcuts: ReadonlyMap<MetroRoom, Offcut>;
  service: ReadonlySet<MetroRoom>;
};

export function metroDoors(
  { ownerOf, regionOf }: Regions,
  { doorwaysIn, openingsBetween }: Doorways,
  rooms: MetroRooms,
  { stationAt }: Tracks,
): MetroDoors {
  const { groundAt, spotsBy } = rooms;
  const ways = memo<Ways>(2 ** 10);

  const isMaze = (room: MetroRoom): boolean => groundAt(room) === 'maze';

  /** The cells of a region, and the walls opened between any two of its rooms. */
  function within(of: Cell): Within {
    const first = firstCellOf(of);
    const regions: Region[] = [];
    const opened: Wall[] = [];
    for (let j = 0; j < CELLS_ACROSS; j += 1) {
      for (let i = 0; i < CELLS_ACROSS; i += 1) {
        const cell = { x: first.x + BigInt(i), y: first.y + BigInt(j) };
        const region = regionOf(METRO_FLOOR, cell);
        regions.push(region);
        const inside = [
          ...region.passages,
          ...doorwaysIn(METRO_FLOOR, cell).keys(),
        ];
        for (const wall of inside) opened.push(wallAt(region, wall));
        const besides = [
          ...(i + 1 < CELLS_ACROSS ? [{ ...cell, x: cell.x + 1n }] : []),
          ...(j + 1 < CELLS_ACROSS ? [{ ...cell, y: cell.y + 1n }] : []),
        ];
        for (const beside of besides)
          opened.push(...openingsBetween(METRO_FLOOR, cell, beside));
      }
    }
    return { regions, opened };
  }

  /** The openings a region has out into those beside it. */
  function outOf(region: Cell): Wall[] {
    const first = firstCellOf(region);
    const last = BigInt(CELLS_ACROSS - 1);
    return Array.from({ length: CELLS_ACROSS }, (_, nth) =>
      BigInt(nth),
    ).flatMap((on) =>
      (
        [
          [0n, on, -1n, 0n],
          [last, on, 1n, 0n],
          [on, 0n, 0n, -1n],
          [on, last, 0n, 1n],
        ] as const
      ).flatMap(([i, j, east, south]) => {
        const cell = { x: first.x + i, y: first.y + j };
        const beyond = { x: cell.x + east, y: cell.y + south };
        const corner = cornerOf(beyond);
        return isRoom(METRO_FLOOR, corner.x, corner.y)
          ? openingsBetween(METRO_FLOOR, cell, beyond)
          : [];
      }),
    );
  }

  /** Where doors of `main`, what a region still is, are wanted for the openings `out` of it. */
  function wantedBy(out: readonly Wall[], main: Remnant): Spot[] {
    const isMain = new Set(main.rooms);
    const wanted: Spot[] = [];
    for (const wall of out) {
      const sides = [metroRoomAt(wall), metroRoomAt(farRoom(wall))];
      const own = sides.find((room) => isMain.has(room));
      if (own !== undefined && sides.every((room) => isMaze(room))) continue;
      const middle = middleOfWall(wall);
      if (own !== undefined) {
        wanted.push(middle);
        continue;
      }
      const spots = spotsBy(metroRoomAt(wall)).map((centre) => ({ centre }));
      wanted.push(nearest(spots, middle)?.centre ?? middle);
    }
    return wanted;
  }

  /** A piece as an offcut, `out` being the openings there were out of its region. */
  function offcutOf(piece: Remnant, out: readonly Wall[]): Offcut {
    const isOwn = new Set(piece.rooms);
    const onward = out.flatMap((wall) => {
      const [near, far] = [wall, farRoom(wall)];
      if (!isMaze(metroRoomAt(near)) || !isMaze(metroRoomAt(far))) return [];
      if (isOwn.has(metroRoomAt(near))) return [far];
      return isOwn.has(metroRoomAt(far)) ? [near] : [];
    });
    return { onward };
  }

  /** The service passages of a region with the doors `cut`, `out` being the openings there were out of it. */
  function serviceOf(
    cut: readonly Shore[],
    { beside }: Left,
    out: readonly Wall[],
  ): ReadonlySet<MetroRoom> {
    const open = new Map<MetroRoom, number>();
    for (const wall of out) {
      const sides = [metroRoomAt(wall), metroRoomAt(farRoom(wall))];
      if (!sides.every((room) => isMaze(room))) continue;
      for (const room of sides) open.set(room, (open.get(room) ?? 0) + 1);
    }
    const onto = (isStation: boolean): Set<MetroRoom> =>
      new Set(
        cut
          .filter((door) => door.isStation === isStation)
          .map(({ from }) => from),
      );
    const stations = onto(true);
    return servicePassages(onto(false), {
      beside,
      waysOut: (room) => open.get(room) ?? 0,
      isPublic: (room) => stations.has(room),
    });
  }

  function waysAt(region: Cell): Ways {
    const left = leftOf(within(region), rooms);
    const [main, ...rest] = left.pieces;
    const offcuts = new Map<MetroRoom, Offcut>();
    const { knocked, through } = left;
    const nothing = new Set<never>();
    if (main === undefined)
      return { doors: nothing, knocked, through, offcuts, service: nothing };
    const out = outOf(region);
    const cut: Shore[] = [];
    /** Whether a train has room to pass the steps behind a door there, as it has to pass a tunnel's walls. */
    const isClear = (shore: Shore): boolean =>
      clearOf(shore, spotsBy) > TRACK_TAKES_WITHIN.tunnel ** 2;
    /** A wall onto a tunnel by preference, with room for its steps or the most there is, and one that had an opening in it. */
    const byRight = ({ shores }: Remnant): Shore | undefined => {
      const tunnels = shores.filter(({ isStation }) => !isStation);
      const clear = tunnels.filter((shore) => isClear(shore));
      return (
        clear.find(({ isOpened }) => isOpened) ??
        clear[0] ??
        nearestBy(tunnels, (shore) => -clearOf(shore, spotsBy)) ??
        shores.find(({ isOpened }) => isOpened)
      );
    };
    for (const piece of rest) {
      const door = byRight(piece);
      if (door === undefined) {
        const [x, y] = placeOfMetroRoom(piece.rooms[0] ?? 0);
        throw new Error(`No way out of room (${x}, ${y}) to the metro`);
      }
      cut.push(door);
      const offcut = offcutOf(piece, out);
      for (const room of piece.rooms) offcuts.set(room, offcut);
    }
    const clear = main.shores.filter((shore) => isClear(shore));
    for (const at of wantedBy(out, main)) {
      const door = nearest(clear, at) ?? nearest(main.shores, at);
      if (door !== null) cut.push(door);
    }
    const stations = main.shores.filter(({ isStation }) => isStation);
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const at = [Number(region.x) + i, Number(region.y) + j] as const;
      const middle = stationAt(at)?.centre;
      if (middle === undefined) continue;
      const door = nearest(stations, middle);
      if (
        door &&
        squaredBetween(door.centre, middle) < NEAR_STATION * NEAR_STATION
      )
        cut.push(door);
    }
    if (cut.length === rest.length) {
      // With every opening it had out of it there still, it has a way out.
      const door = byRight(main);
      if (door !== undefined) cut.push(door);
    }
    return {
      doors: new Set(cut.map(({ onto }) => mazeWallKey(onto))),
      knocked,
      through,
      offcuts,
      service: serviceOf(cut, left, out),
    };
  }

  const waysBy = (room: Cell): Ways => {
    const { x, y } = ownerOf(METRO_FLOOR, room);
    const across = BigInt(CELLS_ACROSS);
    const region = { x: x / across, y: y / across };
    return ways(`${region.x}/${region.y}`, () => waysAt(region));
  };

  const offcutBy = (room: Cell): Offcut | undefined =>
    waysBy(room).offcuts.get(metroRoomAt(room));

  /** Offcuts may open to one another over their regions' border, and be cut off together. */
  function isCutOff(room: Cell): boolean {
    const own = offcutBy(room);
    if (own === undefined) return false;
    const reached = new Set([own]);
    for (const { onward } of reached) {
      for (const to of onward) {
        const next = offcutBy(to);
        if (next === undefined) return false;
        reached.add(next);
      }
    }
    return true;
  }

  /** A scrap is whatever it is come to from. */
  function isBehind(room: Cell): boolean {
    const { service, through } = waysBy(room);
    const own = metroRoomAt(room);
    const from = through.get(own);
    if (from !== undefined) {
      const [x, y] = placeOfMetroRoom(from);
      return isBehind({ x: BigInt(x), y: BigInt(y) });
    }
    return service.has(own) || isCutOff(room);
  }

  return {
    isDoorOf: (room, wall) => waysBy(room).doors.has(mazeWallKey(wall)),
    isKnocked: (wall) =>
      [wall, farRoom(wall)].some((room) =>
        waysBy(room).knocked.has(mazeWallKey(wall)),
      ),
    isBehind,
  };
}
