import { isRoom, type Room } from '../../room';
import { type Cutter, WALL_KINDS, type WallKind } from './doorways';
import type { GridSquare } from './maze-bends';
import { CELL_SIDE } from './maze-lens';
import { cornerOf, plotCellOf } from './maze-owners';
import { assertWall, farRoom, type Wall, wallsFrom } from './maze-regions';
import { type Ground, type Grounds, ROOM_GROUNDS } from './metro-rooms';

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
 * What is told of a wall: the place of its kind in `WALL_KINDS`, and over that
 * the place in `ROOM_GROUNDS` of the ground of the room that names it.
 */
const GROUND_SHIFT = 2;
const KIND_BITS = (1 << GROUND_SHIFT) - 1;
if (WALL_KINDS.length > KIND_BITS + 1) {
  throw new RangeError('More kinds of wall than there are bits for');
}

function kindAt(told: number): WallKind {
  const kind = WALL_KINDS[told & KIND_BITS];
  if (kind === undefined) throw new RangeError(`No kind of wall in ${told}`);
  return kind;
}

function groundAt(told: number): Ground {
  const ground = ROOM_GROUNDS[told >> GROUND_SHIFT];
  if (ground === undefined) throw new RangeError(`No ground in ${told}`);
  return ground;
}

/**
 * The kinds of every wall named by a room of `square`, and what each room is,
 * for a copy of the same maze to be told. What is no wall between two rooms of
 * the floor, or no room of it, is left 0, never being asked about.
 */
export function wallsToTell(
  { cutKind, groundOf }: Cutter & Grounds,
  square: GridSquare,
): Uint8Array<ArrayBuffer> {
  const { n, at } = square;
  return Uint8Array.from(wallsFrom(cornerOf(at), CELL_SIDE), (wall) => {
    const { x, y } = wall;
    if (!isRoom(n, x, y)) return 0;
    const ground = ROOM_GROUNDS.indexOf(groundOf({ n, x, y })) << GROUND_SHIFT;
    const far = farRoom(wall);
    if (!isRoom(n, far.x, far.y)) return ground;
    return ground | WALL_KINDS.indexOf(cutKind(n, wall));
  });
}

export type Told = Cutter &
  Grounds & {
    /** Takes the walls of `square` as `wallsToTell` gave them of another copy of this very maze. */
    tell: (square: GridSquare, kinds: Uint8Array) => void;
    /** Whether the walls of `square` have been told, and so cost nothing to ask about. */
    isTold: (square: GridSquare) => boolean;
  };

/**
 * `cutKind` and `groundOf` answering from the squares told them, and working
 * out for themselves what is in any other, which takes longer than a frame
 * where nothing of a floor is laid.
 */
export function toldFirst({ cutKind, groundOf }: Cutter & Grounds): Told {
  const told = new Map<string, Uint8Array>();
  const toldOf = (n: number, wall: Wall): number | undefined =>
    told.get(squareKey(squareHolding({ n, ...wall })))?.[placeOfWall(wall)];
  return {
    cutKind: (n, wall) => {
      assertWall(n, wall);
      const kind = toldOf(n, wall);
      return kind === undefined ? cutKind(n, wall) : kindAt(kind);
    },
    groundOf: (room) => {
      const { n, x, y } = room;
      const ground = toldOf(n, { across: 'east', x, y });
      return ground === undefined ? groundOf(room) : groundAt(ground);
    },
    tell: (square, kinds) => {
      if (told.size >= KEPT_SQUARES) told.clear();
      told.set(squareKey(square), kinds);
    },
    isTold: (square) => told.has(squareKey(square)),
  };
}
