import { memo } from '@/dice/shared/lib/memo';

import { isRoom, type Room, roomKey, type Step, STEPS } from '../../room';
import { type Area, areaKey, areasOf, gapsOf } from './areas';
import { STRAIGHT } from './corner';
import type { Point } from './sight-lines';
import { opens, type Walls } from './walls';

/**
 * A rectangle of floor with nothing standing in it, so that a straight line
 * comes into it once and sees across: two rooms each way at the least, all open
 * to one another, or an area by itself. Its rooms are by their north-west
 * corners.
 */
export type Bay = {
  key: string;
  areas: readonly Area[];
  rooms: ReadonlyArray<{ room: Room; key: string; at: Point }>;
};

/** A way from one bay straight into another, `left` and `right` as a `Gap` has them. */
type Opening = { into: Bay; left: Point; right: Point };

/** The bays about a room, cut as they are asked for. */
export type Bays = {
  bayOf: (area: Area) => Bay;
  /** Every way out of a bay that is not too far. */
  openingsOf: (bay: Bay) => readonly Opening[];
};

/** A rectangle of rooms, by how far east and south of the eye's the ones at its ends are. */
type Span = { west: number; east: number; north: number; south: number };

const [EAST, SOUTH, WEST, NORTH] = STEPS;

/** Ways to have two rooms each way about one. */
const SQUARES = [EAST, WEST].flatMap((aside) =>
  [SOUTH, NORTH].map((on) => [aside, on] as const),
);

const isSame = ([ax, ay]: Point, [bx, by]: Point): boolean =>
  ax === bx && ay === by;

/** How far the room at `(east, south)` lies from the eye's, at its nearest. */
const offAt = ([east, south]: Point): number =>
  Math.hypot(Math.max(0, Math.abs(east) - 1), Math.max(0, Math.abs(south) - 1));

const roomsIn = ({ west, east, north, south }: Span): Point[] =>
  Array.from({ length: south - north + 1 }, (_, down) =>
    Array.from(
      { length: east - west + 1 },
      (__, over): Point => [west + over, north + down],
    ),
  ).flat();

/** The line of rooms next to `span` towards a step. */
const besideOn = (span: Span, [dx, dy]: Step): Span => {
  const [over, down] = [
    dx > 0 ? span.east + 1 : span.west - 1,
    dy > 0 ? span.south + 1 : span.north - 1,
  ];
  return dx === 0
    ? { ...span, north: down, south: down }
    : { ...span, west: over, east: over };
};

const spanning = (a: Span, b: Span): Span => ({
  west: Math.min(a.west, b.west),
  east: Math.max(a.east, b.east),
  north: Math.min(a.north, b.north),
  south: Math.max(a.south, b.south),
});

/**
 * The bays within `far` room sides of `seat`, which is one by itself: a line of
 * sight begins anywhere in it, and in no room beside it.
 */
export function baysAbout(seat: Room, far: number, walls: Walls): Bays {
  const { slants = STRAIGHT } = walls;
  const { n, x, y } = seat;
  const held = new Map<string, Bay>();
  const kept = memo<readonly Opening[]>();

  const roomAt = ([east, south]: Point): Room => ({
    n,
    x: x + BigInt(east),
    y: y + BigInt(south),
  });
  const placeOf = (room: Room): Point => [
    Number(room.x - x),
    Number(room.y - y),
  ];

  const isFree = (at: Point): boolean => {
    const room = roomAt(at);
    return (
      offAt(at) <= far &&
      !held.has(roomKey(room)) &&
      slants.cutsOf(room).length === 0
    );
  };

  /** `span` with the rooms next to it towards `step`, where nothing stands about them; null where something does. */
  function widened(span: Span, step: Step): Span | null {
    const beside = besideOn(span, step);
    const along = step[0] === 0 ? EAST : SOUTH;
    const rooms = roomsIn(beside);
    const isOpen = rooms.every((at, nth) => {
      const room = roomAt(at);
      const from = roomAt([at[0] - step[0], at[1] - step[1]]);
      return (
        isRoom(n, room.x, room.y) &&
        opens(walls, from, step) &&
        (nth === rooms.length - 1 || opens(walls, room, along))
      );
    });
    return isOpen && rooms.every((at) => isFree(at))
      ? spanning(span, beside)
      : null;
  }

  /** The widest rectangle about a room, as growing one each way in turn finds it. */
  function grown([east, south]: Point): Span {
    const alone = { west: east, east, north: south, south };
    if (!isFree([east, south])) return alone;
    let span: Span | null = null;
    for (const [aside, on] of SQUARES) {
      const two = widened(alone, aside);
      span = two && widened(two, on);
      if (span !== null) break;
    }
    if (span === null) return alone;
    for (let still = 0; still < STEPS.length; ) {
      for (const step of STEPS) {
        const wider = widened(span, step);
        still = wider === null ? still + 1 : 0;
        span = wider ?? span;
      }
    }
    return span;
  }

  function hold(areas: readonly Area[], key: string): Bay {
    const rooms = areas.map(({ room }) => ({
      room,
      key: roomKey(room),
      at: placeOf(room),
    }));
    const bay = { key, areas, rooms };
    for (const area of areas) held.set(areaKey(area), bay);
    return bay;
  }

  for (const area of areasOf(walls, seat)) hold([area], areaKey(area));

  const bayOf = (area: Area): Bay => {
    const key = areaKey(area);
    const had = held.get(key);
    if (had !== undefined) return had;
    if (area.corner !== null) return hold([area], key);
    const rooms = roomsIn(grown(placeOf(area.room)));
    return hold(
      rooms.map((at) => ({ room: roomAt(at), corner: null })),
      key,
    );
  };

  function openingsFrom(bay: Bay): Opening[] {
    const found: Opening[] = [];
    for (const area of bay.areas) {
      const [east, south] = placeOf(area.room);
      for (const gap of gapsOf(walls, area)) {
        if (offAt(placeOf(gap.into.room)) > far) continue;
        const into = bayOf(gap.into);
        if (into === bay) continue;
        const left: Point = [east + gap.left.u, south + gap.left.v];
        const right: Point = [east + gap.right.u, south + gap.right.v];
        // Gaps side by side are one: a wall's worth each would be walked apart.
        const beside = found.find(
          (one) =>
            one.into === into &&
            (isSame(one.right, left) || isSame(one.left, right)),
        );
        if (beside === undefined) found.push({ into, left, right });
        else if (isSame(beside.right, left)) beside.right = right;
        else beside.left = left;
      }
    }
    return found;
  }

  return { bayOf, openingsOf: (bay) => kept(bay.key, () => openingsFrom(bay)) };
}
