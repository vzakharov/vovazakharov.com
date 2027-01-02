import type { Stop } from '../../chart';
import {
  assertWall,
  CELL_SIDE,
  cornerOf,
  type Cutter,
  farRoom,
  type GridSquare,
  plotCellOf,
  type Wall,
  WALL_KINDS,
  type WallKind,
  wallsFrom,
} from '../../floor';
import type { Tracked } from '../../line';
import { type Ground, type Grounds, ROOM_GROUNDS } from '../../metro';
import {
  cellsFrom,
  type GroundPose,
  isRoom,
  isSameCell,
  type Room,
} from '../../room';

/** How many squares are kept told: a long walk's, and what its portals lead to, in 2 MB. */
const KEPT_SQUARES = 2 ** 12;

/** The square of `CELL_SIDE` by `CELL_SIDE` rooms that `room` is in, walls being told by the square. */
export const squareHolding = ({ n, x, y }: Room): GridSquare => ({
  n,
  at: plotCellOf({ x, y }),
});

export const squareKey = ({ n, at: { x, y } }: GridSquare): string =>
  `${n}/${x}/${y}`;

export const distinctSquares = (
  squares: readonly GridSquare[],
): GridSquare[] => [
  ...new Map(squares.map((square) => [squareKey(square), square])).values(),
];

/** Where in its square's kinds the kind of `wall` is: they stand in `wallsFrom`'s order. */
const placeOfWall = ({ across, x, y }: Wall): number => {
  const inSquare = (at: bigint): number => Number(at % BigInt(CELL_SIDE));
  return (
    2 * (inSquare(y) * CELL_SIDE + inSquare(x)) + (across === 'east' ? 0 : 1)
  );
};

/**
 * What is told of a wall: the place of its kind in `WALL_KINDS`, over that the
 * place in `ROOM_GROUNDS` of the ground of the room that names it, over that
 * whether the room is a backroom, and over that one more than the place among
 * its square's `stations` of the one it is of.
 */
const GROUND_SHIFT = 2;
const BACKROOM_BIT = 1 << 4;
const STATION_SHIFT = 5;
const TWO_BITS = 3;
/** The most stations a square can have rooms of: they are a region apart. */
const MOST_STATIONS = 7;
if (Math.max(WALL_KINDS.length, ROOM_GROUNDS.length) > TWO_BITS + 1) {
  throw new RangeError('More to tell of a wall than there are bits for');
}

function kindAt(told: number): WallKind {
  const kind = WALL_KINDS[told & TWO_BITS];
  if (kind === undefined) throw new RangeError(`No kind of wall in ${told}`);
  return kind;
}

function groundAt(told: number): Ground {
  const ground = ROOM_GROUNDS[(told >> GROUND_SHIFT) & TWO_BITS];
  if (ground === undefined) throw new RangeError(`No ground in ${told}`);
  return ground;
}

/** All there is to tell of a square of rooms. */
export type SquareTold = Tracked & {
  /**
   * The kinds of every wall named by a room of it, and what each room is, and
   * of which station. What is no wall between two rooms of the floor, or no room
   * of it, is left 0, never being asked about.
   */
  kinds: Uint8Array<ArrayBuffer>;
  /** The stations it has rooms of. */
  stations: readonly Stop[];
  /** The cameras that hang in its rooms. */
  cameras: readonly GroundPose[];
};

/** What a copy of the same maze is to be told of `square`. */
export function squareToTell(
  rolled: Cutter & Grounds,
  square: GridSquare,
): SquareTold {
  const { cutKind, groundOf, isBackroom, stationOf, cameraIn, spansBy } =
    rolled;
  const { n, at } = square;
  const corner = cornerOf(at);
  const stations: Stop[] = [];
  const stationBits = (station: Stop | null): number => {
    if (station === null) return 0;
    const isSame = ({ at: [i, j] }: Stop): boolean =>
      i === station.at[0] && j === station.at[1];
    const known = stations.findIndex((one) => isSame(one));
    const place = known === -1 ? stations.push(station) : known + 1;
    if (place > MOST_STATIONS) throw new RangeError('Too many stations');
    return place << STATION_SHIFT;
  };
  const kinds = Uint8Array.from(wallsFrom(corner, CELL_SIDE), (wall) => {
    const { x, y } = wall;
    if (!isRoom(n, x, y)) return 0;
    const room =
      (ROOM_GROUNDS.indexOf(groundOf({ n, x, y })) << GROUND_SHIFT) |
      (isBackroom({ n, x, y }) ? BACKROOM_BIT : 0) |
      stationBits(stationOf({ n, x, y }));
    const far = farRoom(wall);
    if (!isRoom(n, far.x, far.y)) return room;
    return room | WALL_KINDS.indexOf(cutKind(n, wall));
  });
  const cameras =
    stations.length === 0
      ? []
      : cellsFrom(corner, CELL_SIDE).flatMap(
          (room) => cameraIn({ n, ...room }) ?? [],
        );
  return { kinds, stations, cameras, spans: spansBy({ n, ...corner }) };
}

export type Told = Cutter &
  Grounds & {
    /** Takes what `squareToTell` gave of `square` in another copy of this very maze. */
    tell: (square: GridSquare, told: SquareTold) => void;
    /** Whether `square` has been told of, and so costs nothing to ask about. */
    isTold: (square: GridSquare) => boolean;
  };

/**
 * `laid` answering from the squares told it, and working out for itself what is
 * in any other, which takes longer than a frame where nothing of a floor is
 * laid.
 */
export function toldFirst(laid: Cutter & Grounds): Told {
  const told = new Map<string, SquareTold>();
  const toldBy = ({ n, x, y }: Room): SquareTold | undefined =>
    told.get(squareKey(squareHolding({ n, x, y })));
  const toldOf = (n: number, wall: Wall): number | undefined =>
    toldBy({ n, ...wall })?.kinds[placeOfWall(wall)];
  const toldOfRoom = ({ n, x, y }: Room): number | undefined =>
    toldOf(n, { across: 'east', x, y });
  return {
    cutKind: (n, wall) => {
      assertWall(n, wall);
      const kind = toldOf(n, wall);
      return kind === undefined ? laid.cutKind(n, wall) : kindAt(kind);
    },
    groundOf: (room) => {
      const ground = toldOfRoom(room);
      return ground === undefined ? laid.groundOf(room) : groundAt(ground);
    },
    isBackroom: (room) => {
      const one = toldOfRoom(room);
      return one === undefined
        ? laid.isBackroom(room)
        : (one & BACKROOM_BIT) !== 0;
    },
    stationOf: (room) => {
      const station = toldOfRoom(room);
      if (station === undefined) return laid.stationOf(room);
      return toldBy(room)?.stations[(station >> STATION_SHIFT) - 1] ?? null;
    },
    cameraIn: (room) => {
      const one = toldBy(room);
      return one === undefined
        ? laid.cameraIn(room)
        : (one.cameras.find((camera) => isSameCell(camera, room)) ?? null);
    },
    spansBy: (room) => toldBy(room)?.spans ?? laid.spansBy(room),
    tell: (square, one) => {
      if (told.size >= KEPT_SQUARES) told.clear();
      told.set(squareKey(square), one);
    },
    isTold: (square) => told.has(squareKey(square)),
  };
}
