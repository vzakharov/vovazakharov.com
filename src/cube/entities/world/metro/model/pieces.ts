/**
 * What the metro leaves of one of the maze's 64-room regions: the pieces its
 * rooms are in with some of them taken. A scrap of one or two rooms is knocked
 * through into what is beside it, its own region or the next, so that a tunnel,
 * which leaves one every few rooms, is no row of cupboards.
 */
import type { Centred } from '@/scene/shared/lib/plane';

import {
  cornerOf,
  eastOf,
  farRoom,
  mazeWallKey,
  type Region,
  southOf,
  type Wall,
} from '../../floor';
import type { Spot } from '../../line';
import {
  METRO_SIDE,
  metroBeside,
  type MetroRoom,
  metroRoomAt,
  metroWallBetween,
  middleOfWall,
  type WithBeside,
  type WithGrounds,
} from './rooms';

/** A wall between a room left to the maze and one of the metro's. */
export type Shore = Centred<Spot> & {
  onto: Wall;
  /** The room left to the maze, and the metro's. */
  from: MetroRoom;
  to: MetroRoom;
  isOpened: boolean;
  isStation: boolean;
};

/** A piece of what is left of a region: its rooms, and its walls onto the metro. */
export type Remnant = { rooms: MetroRoom[]; shores: Shore[] };

/** A region's cells, and the walls opened between any two of its rooms. */
export type Within = { regions: readonly Region[]; opened: readonly Wall[] };

/** What is knocked through for the scraps. */
export type Knocked = {
  /** The walls of the maze a scrap is come to through now. */
  knocked: ReadonlySet<string>;
  /** The room of another region each room of a scrap is come to from, where it is from one. */
  through: ReadonlyMap<MetroRoom, MetroRoom>;
};

/** What a region is in now. */
export type Left = WithBeside &
  Knocked & {
    /** The pieces that open to none of their region's others, the largest first. */
    pieces: readonly Remnant[];
  };

/** The pieces as they are cut off from each other, and what each room opens to, the metro's among them. */
function cutUp(
  { regions, opened }: Within,
  groundAt: WithGrounds['groundAt'],
): { pieces: Remnant[]; beside: Map<MetroRoom, MetroRoom[]> } {
  const isMaze = (room: MetroRoom): boolean => groundAt(room) === 'maze';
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
  const pieces: Remnant[] = [];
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
          from: room,
          to,
          isOpened: on.includes(to),
          isStation: groundAt(to) === 'station',
        });
      }
    }
    for (const room of rooms) found.add(room);
    pieces.push({ rooms: [...rooms], shores });
  }
  return { pieces, beside };
}

/** What the metro leaves of a region. */
export function leftOf(
  within: Within,
  { groundAt, isScrap }: WithGrounds,
): Left {
  const { pieces, beside } = cutUp(within, groundAt);
  const knocked = new Set<string>();
  const through = new Map<MetroRoom, MetroRoom>();
  const isOne = ({ rooms }: Remnant): boolean =>
    rooms.some((one) => isScrap(one));
  const whole = pieces.filter((piece) => !isOne(piece));
  const pieceOf = new Map(
    whole.flatMap((piece) => piece.rooms.map((room) => [room, piece] as const)),
  );
  const waysOf = ({
    rooms,
  }: Remnant): Array<{ from: MetroRoom; to: MetroRoom }> =>
    rooms.flatMap((from) => metroBeside(from).map((to) => ({ from, to })));

  /** Knocks `scrap` through into a piece of its region; whether there is one beside it. */
  function joins(scrap: Remnant): boolean {
    for (const { from, to } of waysOf(scrap)) {
      const piece = pieceOf.get(to);
      if (piece === undefined) continue;
      knocked.add(mazeWallKey(metroWallBetween(from, to)));
      beside.get(from)?.push(to);
      beside.get(to)?.push(from);
      piece.rooms.push(...scrap.rooms);
      piece.shores.push(...scrap.shores);
      for (const room of scrap.rooms) pieceOf.set(room, piece);
      return true;
    }
    return false;
  }

  /** Knocks `scrap` through into the region beside its own; whether there is more than a scrap of it there. */
  function goesThrough(scrap: Remnant): boolean {
    const way = waysOf(scrap).find(
      ({ to }) => !beside.has(to) && groundAt(to) === 'maze' && !isScrap(to),
    );
    if (way === undefined) return false;
    knocked.add(mazeWallKey(metroWallBetween(way.from, way.to)));
    for (const room of scrap.rooms) through.set(room, way.to);
    return true;
  }

  let scraps = pieces.filter((piece) => isOne(piece));
  for (let were = Infinity; scraps.length < were; ) {
    were = scraps.length;
    scraps = scraps.filter((scrap) => !joins(scrap));
  }
  const shut = scraps.filter((scrap) => !goesThrough(scrap));
  return {
    pieces: [...whole, ...shut].toSorted(
      (a, b) =>
        b.rooms.length - a.rooms.length ||
        (a.rooms[0] ?? 0) - (b.rooms[0] ?? 0),
    ),
    beside: new Map(
      [...beside].map(([room, on]) => [
        room,
        on.filter((to) => beside.has(to)),
      ]),
    ),
    knocked,
    through,
  };
}
