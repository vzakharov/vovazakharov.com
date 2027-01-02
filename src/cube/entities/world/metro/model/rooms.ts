import { memo } from '@/dice/shared/lib/memo';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import type { Stop } from '../../chart';
import {
  CELL_SIDE,
  type Cutter,
  farRoom,
  type Lenses,
  MOST_STRETCH,
  type Wall,
} from '../../floor';
import {
  type Crossroads,
  middleOfSpan,
  REGION,
  type Span,
  spansOf,
  type Spot,
  TRACK_BY,
  type Tracked,
  type Tracks,
} from '../../line';
import type { Cell, GroundPose, Room } from '../../room';

/** The floor the metro runs on. */
export const METRO_FLOOR = 20;
/** How many rooms a side of it is. */
export const METRO_SIDE = Number(roomsAcross(METRO_FLOOR));

/**
 * What a room of a floor is: the maze's own, or the metro's, whose rooms all
 * stand open to one another. A scrap of the maze that a station cuts off, too
 * small to be left a room of it, joins the station.
 */
export const ROOM_GROUNDS = ['maze', 'tunnel', 'station'] as const;
export type Ground = (typeof ROOM_GROUNDS)[number];

export type WithStations = {
  /** The station a room is of; null for a room of none. */
  stationOf: (room: Room) => Stop | null;
};

/** The floor whose offices the backrooms are dressed as. */
const BACKROOM_DRESS = 2;

/** The dresses of floor `n`'s rooms, its own first. */
export const dressesOn = (n: number): readonly number[] =>
  n === METRO_FLOOR ? [n, BACKROOM_DRESS] : [n];

export type WithBackrooms = {
  /** Whether a room of the maze's is one for the metro's staff, which doors alone lead to. */
  isBackroom: (room: Room) => boolean;
};

export type WithDresses = WithBackrooms & {
  /** The floor a room is dressed as: its own, but for a backroom. */
  dressOf: (room: Room) => number;
};

export type WithCameras = {
  /** The camera over a station's platform, where a room is the one it hangs in. */
  cameraIn: (room: Room) => GroundPose | null;
};

export type Grounded = {
  /** What a room is: on any floor but the metro's, the maze's own. */
  groundOf: (room: Room) => Ground;
};

/** What ground each room is, and of what station. */
export type StationGrounds = Grounded & WithStations;

export type Grounds = StationGrounds &
  WithBackrooms &
  WithCameras & {
    /** The stretches of track no further than `SPANS_BY` rooms from the square of `CELL_SIDE` rooms a room is in, none on any other floor. */
    spansBy: (room: Room) => readonly Span[];
  };

/** The floor a room is dressed as. */
export const dressOf = ({ isBackroom }: WithBackrooms, room: Room): number =>
  isBackroom(room) ? BACKROOM_DRESS : room.n;

/** How far from a room's square the middle of a stretch of track may be for the square to be told of it: farther than any that reaches its rooms. In rooms. */
const SPANS_BY = 2;

/** How far to either side of the middle of the tracks their trains need: a platform's edge is there, and no wall is nearer. In rooms. */
export const TRACK_CLEAR = 0.69;

/**
 * Every room this near a point of a track, a platform's track or a hall is
 * taken for it whole. In rooms. A tunnel's wall is as near its track as a train
 * lets it be: with the points half a room apart, `TRACK_CLEAR` from its middle.
 */
export const TRACK_TAKES_WITHIN = {
  tunnel: 0.74,
  platform: 1.9,
  hall: 0.7,
} as const;

/** The most rooms of a scrap. */
const SCRAP = 2;

/** How far in rooms from a square a border's own track may still take a room of it. */
const REACH = 14;
/** How far apart the points are that a square's surroundings are put through the lens by. */
const RING = 4;

/** A room of the metro's floor, as one number: row by row from its north-west one. */
export type MetroRoom = number;
export const metroRoomAt = ({ x, y }: Cell): MetroRoom =>
  Number(y) * METRO_SIDE + Number(x);
export const placeOfMetroRoom = (room: MetroRoom): Spot => [
  room % METRO_SIDE,
  Math.floor(room / METRO_SIDE),
];

export const asCell = ([x, y]: Spot): Cell => ({ x: BigInt(x), y: BigInt(y) });

/** The rooms beside one, east, south, west and north, but those past the floor's sides. */
export function metroBeside(room: MetroRoom): MetroRoom[] {
  const [x, y] = placeOfMetroRoom(room);
  const beside: MetroRoom[] = [];
  if (x < METRO_SIDE - 1) beside.push(room + 1);
  if (y < METRO_SIDE - 1) beside.push(room + METRO_SIDE);
  if (x > 0) beside.push(room - 1);
  if (y > 0) beside.push(room - METRO_SIDE);
  return beside;
}

/** The wall between two rooms side by side. */
export function metroWallBetween(a: MetroRoom, b: MetroRoom): Wall {
  return {
    across: Math.abs(a - b) === 1 ? 'east' : 'south',
    ...asCell(placeOfMetroRoom(Math.min(a, b))),
  };
}

export type WithBeside = {
  /** The rooms of a region one may go on to from each, inside the region. */
  beside: ReadonlyMap<MetroRoom, readonly MetroRoom[]>;
};

export type WithGrounds = {
  groundAt: (room: MetroRoom) => Ground;
  /** Whether a room left to the maze is of a scrap the maze has no walk to. */
  isScrap: (room: MetroRoom) => boolean;
};

export type MetroRooms = WithGrounds & {
  /** The crossroads whose station a room is of; null for a room of none. */
  crossroadsOf: (room: MetroRoom) => Crossroads | null;
  /** The points of tracks in reach of a room. */
  spotsBy: (room: MetroRoom) => readonly Spot[];
  /** As `Grounds` has it. */
  spansBy: (room: MetroRoom) => readonly Span[];
};

/**
 * What tracks take of the square of rooms of a cell's side, by `ROOM_GROUNDS`,
 * which of `near` a station's rooms are of, one more than its place among them,
 * the tracks' points in reach of it, and their stretches by it.
 */
type Bored = Tracked & {
  taken: Uint8Array;
  /** What each room is found to be, one more than its place in `ROOM_GROUNDS`, 0 where nobody has asked yet: whoever looks for a walk asks it of both rooms of every wall. */
  grounds: Uint8Array;
  nearest: Uint8Array;
  near: readonly Crossroads[];
  middles: readonly Spot[];
};

const AS_TUNNEL = ROOM_GROUNDS.indexOf('tunnel');
const AS_STATION = ROOM_GROUNDS.indexOf('station');

const squareOf = (room: MetroRoom): Spot => {
  const [x, y] = placeOfMetroRoom(room);
  return [Math.floor(x / CELL_SIDE), Math.floor(y / CELL_SIDE)];
};
const placeInSquare = (room: MetroRoom): number => {
  const [x, y] = placeOfMetroRoom(room);
  return (y % CELL_SIDE) * CELL_SIDE + (x % CELL_SIDE);
};

/** So many rooms from `from`, or as many as there are on the floor that way. */
const asFarOn = (at: number, from: number): number =>
  Math.max(0, Math.min(METRO_SIDE, at + from)) - from;

/** Points every half a room from one to another, both among them. */
function between([ax, ay]: Spot, [bx, by]: Spot): Spot[] {
  const long = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  const count = Math.max(1, Math.ceil(2 * long));
  return Array.from({ length: count + 1 }, (_, nth) => [
    ax + ((bx - ax) * nth) / count,
    ay + ((by - ay) * nth) / count,
  ]);
}

/** Which rooms of its floor the metro takes, from `tracks` and the walls of the maze it runs through. */
export function metroRooms(
  { lensAt, lensed }: Lenses,
  { trackBy, stationAt }: Tracks,
  { cutKind }: Cutter,
): MetroRooms {
  const bores = memo<Bored>(2 ** 12);

  /** The crossroads in reach of a square: a border that goes east or south of one, or its station, may take a room of it. */
  function crossroadsBy([cx, cy]: Spot): Crossroads[] {
    const lens = lensAt(METRO_FLOOR, { x: BigInt(cx), y: BigInt(cy) });
    const [west, north] = [cx * CELL_SIDE, cy * CELL_SIDE];
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    const [low, high] = [-REACH, CELL_SIDE + REACH];
    for (let along = low; along < high + RING; along += RING) {
      const on = Math.min(along, high);
      for (const [x, y] of [
        [on, low],
        [on, high],
        [low, on],
        [high, on],
      ] as const) {
        const [u, v] = lensed(lens, [asFarOn(x, west), asFarOn(y, north)]);
        x0 = Math.min(x0, u);
        x1 = Math.max(x1, u);
        y0 = Math.min(y0, v);
        y1 = Math.max(y1, v);
      }
    }
    // The ground between two of the points may be stretched past both.
    const slack = (RING / 2) * MOST_STRETCH;
    const range = (from: number, to: number): number[] => {
      const first = Math.floor((from - slack) / REGION);
      const last = Math.floor((to + slack) / REGION);
      return Array.from({ length: last - first + 1 }, (_, nth) => first + nth);
    };
    return range(x0 + west, x1 + west).flatMap((i) =>
      range(y0 + north, y1 + north).map((j): Crossroads => [i, j]),
    );
  }

  function boredAt([cx, cy]: Spot): Bored {
    const taken = new Uint8Array(CELL_SIDE * CELL_SIDE);
    const nearest = new Uint8Array(CELL_SIDE * CELL_SIDE);
    const near: Crossroads[] = [];
    const spots: Spot[] = [];
    const spans: Span[] = [];
    const [west, north] = [cx * CELL_SIDE, cy * CELL_SIDE];
    const isInReach = (at: number): boolean =>
      at > -REACH && at < CELL_SIDE + REACH;
    /** One more than the place among `near` of a crossroads. */
    const placeNear = ([i, j]: Crossroads): number => {
      const known = near.findIndex(([x, y]) => x === i && y === j);
      return known === -1 ? near.push([i, j]) : known + 1;
    };
    const take = ([px, py]: Spot, far: number, of: Crossroads | null): void => {
      const ground = of === null ? AS_TUNNEL : AS_STATION;
      const [x, y] = [px - west, py - north];
      const last = CELL_SIDE - 1;
      for (
        let j = Math.max(0, Math.floor(y - far));
        j <= Math.min(last, y + far);
        j += 1
      ) {
        for (
          let i = Math.max(0, Math.floor(x - far));
          i <= Math.min(last, x + far);
          i += 1
        ) {
          const dx = Math.max(i - x, 0, x - i - 1);
          const dy = Math.max(j - y, 0, y - j - 1);
          const place = j * CELL_SIDE + i;
          if (dx * dx + dy * dy >= far * far) continue;
          taken[place] = Math.max(taken[place] ?? 0, ground);
          if (of !== null) nearest[place] ||= placeNear(of);
        }
      }
    };
    for (const from of crossroadsBy([cx, cy])) {
      for (const isUpright of [false, true]) {
        const track = trackBy(from, isUpright);
        if (track === null) continue;
        for (const [nth, spot] of track.points.entries()) {
          const by = track.by[nth];
          if (by === TRACK_BY.nothing) continue;
          if (isInReach(spot[0] - west) && isInReach(spot[1] - north)) {
            spots.push(spot);
            if (by === TRACK_BY.platform)
              take(
                spot,
                TRACK_TAKES_WITHIN.platform,
                track.joins[track.ofJoin[nth] === 0 ? 0 : 1],
              );
            else take(spot, TRACK_TAKES_WITHIN.tunnel, null);
          }
        }
        spans.push(
          ...spansOf(track).filter((span) => {
            const [x, y] = middleOfSpan(span);
            return [x - west, y - north].every(
              (on) => on > -SPANS_BY && on < CELL_SIDE + SPANS_BY,
            );
          }),
        );
      }
      const station = stationAt(from);
      for (const end of station?.halls ?? []) {
        for (const spot of between(station?.centre ?? end, end))
          take(spot, TRACK_TAKES_WITHIN.hall, from);
      }
    }
    const grounds = new Uint8Array(CELL_SIDE * CELL_SIDE);
    return { taken, grounds, nearest, near, middles: spots, spans };
  }

  const boredBy = (room: MetroRoom): Bored => {
    const [cx, cy] = squareOf(room);
    return bores(`${cx}/${cy}`, () => boredAt([cx, cy]));
  };
  const takenAt = (room: MetroRoom): number =>
    boredBy(room).taken[placeInSquare(room)] ?? 0;

  const stationTaking = (room: MetroRoom): Crossroads | null => {
    const { nearest, near } = boredBy(room);
    return near[(nearest[placeInSquare(room)] ?? 0) - 1] ?? null;
  };

  /** The rooms the maze has to walk to from `room` now that some are taken, itself among them; null for more than `SCRAP`. */
  function scrapAt(room: MetroRoom): ReadonlySet<MetroRoom> | null {
    const found = new Set([room]);
    for (const from of found) {
      for (const to of metroBeside(from)) {
        if (found.has(to) || takenAt(to) !== 0) continue;
        if (cutKind(METRO_FLOOR, metroWallBetween(from, to)) === 'wall')
          continue;
        found.add(to);
        if (found.size > SCRAP) return null;
      }
    }
    return found;
  }

  function scrapGround(room: MetroRoom): Ground {
    const isByStation = [...(scrapAt(room) ?? [])].some((one) =>
      metroBeside(one).some((to) => takenAt(to) === AS_STATION),
    );
    return isByStation ? 'station' : 'maze';
  }

  function groundFound(room: MetroRoom): Ground {
    const ground = ROOM_GROUNDS[takenAt(room)];
    if (ground !== undefined && ground !== 'maze') return ground;
    // A station's scrap has it beside it, whatever the walls say.
    const isBy = (at: MetroRoom): boolean =>
      metroBeside(at).some((to) => takenAt(to) === AS_STATION);
    if (!isBy(room) && !metroBeside(room).some((to) => isBy(to))) return 'maze';
    return scrapGround(room);
  }

  const groundAt = (room: MetroRoom): Ground => {
    const { grounds } = boredBy(room);
    const place = placeInSquare(room);
    const told = ROOM_GROUNDS[(grounds[place] ?? 0) - 1];
    if (told !== undefined) return told;
    const ground = groundFound(room);
    grounds[place] = ROOM_GROUNDS.indexOf(ground) + 1;
    return ground;
  };

  /** A scrap that is a station's own is of the crossroads of the station beside it. */
  function crossroadsOf(room: MetroRoom): Crossroads | null {
    const taking = stationTaking(room);
    if (taking !== null || groundAt(room) !== 'station') return taking;
    const [by] = [...(scrapAt(room) ?? [])].flatMap((one) =>
      metroBeside(one).flatMap((to) => {
        const crossroads = stationTaking(to);
        return crossroads === null ? [] : [crossroads];
      }),
    );
    return by ?? null;
  }

  return {
    groundAt,
    isScrap: (room) => scrapAt(room) !== null,
    crossroadsOf,
    spotsBy: (room) => boredBy(room).middles,
    spansBy: (room) => boredBy(room).spans,
  };
}

export const middleOfWall = (wall: Wall): Spot => {
  const far = farRoom(wall);
  return [
    (Number(wall.x) + Number(far.x) + 1) / 2,
    (Number(wall.y) + Number(far.y) + 1) / 2,
  ];
};
