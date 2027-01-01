/**
 * The ways between the metro and the maze round it, one 64-room region at a
 * time, whose rooms are in one piece before the metro takes any. What is left
 * of it is in several, and **each has a door onto the metro**, which is in one
 * piece itself: so nobody is walled in, whatever is taken. The largest piece is
 * the region still. It has a door by every opening the region had where the
 * metro runs now, so that two regions have theirs across the tunnel from each
 * other, and one at each station by it. The others are offcuts, with one door
 * each, and the rooms of those nothing else leads to are backrooms: whoever is
 * in one came over the metro.
 */
import type { Centred } from '@/scene/shared/lib/plane';

import { memo } from '@/dice/shared/lib/memo';

import {
  CELL_SIDE,
  cornerOf,
  type Doorways,
  eastOf,
  farRoom,
  mazeWallKey,
  type Region,
  type Regions,
  southOf,
  type Wall,
  wallAt,
} from '../../floor';
import { REGION, type Spot, squaredBetween, type Tracks } from '../../line';
import { type Cell, isRoom } from '../../room';
import {
  METRO_FLOOR,
  METRO_SIDE,
  metroBeside,
  type MetroRoom,
  metroRoomAt,
  type MetroRooms,
  metroWallBetween,
  middleOfWall,
  placeOfMetroRoom,
} from './rooms';

/** How many cells a side of a region of the metro's is. */
const CELLS_ACROSS = REGION / CELL_SIDE;

/** The north-west cell of a region of the metro's. */
const firstCellOf = ({ x, y }: Cell): Cell => ({
  x: x * BigInt(CELLS_ACROSS),
  y: y * BigInt(CELLS_ACROSS),
});

/** How far in rooms a station's middle is at the most from a door of its own. */
const NEAR_STATION = 14;

/** A wall between a room left to the maze and one of the metro's. */
type Shore = Centred<Spot> & {
  onto: Wall;
  isOpened: boolean;
  isStation: boolean;
};

/** A piece of what is left of a region: its rooms, and its walls onto the metro. */
type Piece = { rooms: MetroRoom[]; shores: Shore[] };

/** The one of `things` nearest to `to` by its `centre`, the first of those as near. */
function nearest<T extends Centred<Spot>>(
  things: readonly T[],
  to: Spot,
): T | null {
  let [best, least]: [T | null, number] = [null, Infinity];
  for (const thing of things) {
    const away = squaredBetween(thing.centre, to);
    if (away < least) [best, least] = [thing, away];
  }
  return best;
}

export type MetroDoors = {
  /** Whether a door is in `wall`, between `room`, one left to the maze, and one of the metro's. */
  isDoorOf: (room: Cell, wall: Wall) => boolean;
  /** Whether only the metro leads to `room`, one left to the maze. */
  isCutOff: (room: Cell) => boolean;
};

/** A piece cut off from its region, by the rooms of other regions it still opens to. */
type Offcut = { onward: readonly Cell[] };

/** What the metro does to one region: the doors cut to get out of it, and which offcut each room cut off from it is in. */
type Ways = {
  doors: ReadonlySet<string>;
  offcuts: ReadonlyMap<MetroRoom, Offcut>;
};

export function metroDoors(
  { ownerOf, regionOf }: Regions,
  { doorwaysIn, openingsBetween }: Doorways,
  { groundAt, spotsBy }: MetroRooms,
  { stationAt }: Tracks,
): MetroDoors {
  const ways = memo<Ways>(2 ** 10);

  const isMaze = (room: MetroRoom): boolean => groundAt(room) === 'maze';

  /** The cells of a region, and the walls opened between any two of its rooms. */
  function within(of: Cell): { regions: Region[]; opened: Wall[] } {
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

  /** What the metro leaves of a region, the largest piece first. */
  function piecesOf({ regions, opened }: ReturnType<typeof within>): Piece[] {
    const beside = new Map<MetroRoom, MetroRoom[]>();
    for (const { plot, rooms } of regions) {
      const corner = metroRoomAt(cornerOf(plot.at));
      for (const spot of rooms) {
        const room = corner + southOf(spot) * METRO_SIDE + eastOf(spot);
        if (isMaze(room)) beside.set(room, []);
      }
    }
    for (const wall of opened) {
      const [near, far] = [metroRoomAt(wall), metroRoomAt(farRoom(wall))];
      beside.get(near)?.push(far);
      beside.get(far)?.push(near);
    }
    const found = new Set<MetroRoom>();
    const pieces: Piece[] = [];
    for (const first of beside.keys()) {
      if (found.has(first)) continue;
      const rooms = new Set([first]);
      const shores: Shore[] = [];
      for (const room of rooms) {
        const on = beside.get(room) ?? [];
        for (const to of on) if (beside.has(to)) rooms.add(to);
        for (const to of metroBeside(room)) {
          if (beside.has(to) || isMaze(to)) continue;
          const wall = metroWallBetween(room, to);
          shores.push({
            onto: wall,
            centre: middleOfWall(wall),
            isOpened: on.includes(to),
            isStation: groundAt(to) === 'station',
          });
        }
      }
      for (const room of rooms) found.add(room);
      pieces.push({ rooms: [...rooms], shores });
    }
    return pieces.toSorted(
      (a, b) =>
        b.rooms.length - a.rooms.length ||
        (a.rooms[0] ?? 0) - (b.rooms[0] ?? 0),
    );
  }

  /** Where doors of `main`, what a region still is, are wanted for the openings `out` of it. */
  function wantedBy(out: readonly Wall[], main: Piece): Spot[] {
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
  function offcutOf({ rooms }: Piece, out: readonly Wall[]): Offcut {
    const isOwn = new Set(rooms);
    const onward = out.flatMap((wall) => {
      const [near, far] = [wall, farRoom(wall)];
      if (!isMaze(metroRoomAt(near)) || !isMaze(metroRoomAt(far))) return [];
      if (isOwn.has(metroRoomAt(near))) return [far];
      return isOwn.has(metroRoomAt(far)) ? [near] : [];
    });
    return { onward };
  }

  function waysAt(region: Cell): Ways {
    const [main, ...rest] = piecesOf(within(region));
    const offcuts = new Map<MetroRoom, Offcut>();
    if (main === undefined) return { doors: new Set(), offcuts };
    const out = outOf(region);
    const cut: Shore[] = [];
    /** A wall that had an opening in it, and by preference one onto a tunnel. */
    const byRight = ({ shores }: Piece): Shore | undefined => {
      const opened = shores.filter(({ isOpened }) => isOpened);
      return opened.find(({ isStation }) => !isStation) ?? opened[0];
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
    const wanted = wantedBy(out, main).map((at) => nearest(main.shores, at));
    for (const door of wanted) if (door !== null) cut.push(door);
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
      offcuts,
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

  return {
    isDoorOf: (room, wall) => waysBy(room).doors.has(mazeWallKey(wall)),
    isCutOff,
  };
}
