import { type Cutter, WALL_KINDS, type WallKind } from './doorways';
import type { GridSquare } from './maze-bends';
import { CELL_SIDE } from './maze-lens';
import { cornerOf, plotCellOf } from './maze-owners';
import { assertWall, farRoom, type Wall } from './maze-regions';
import { isRoom, type Room } from './room';

/** How many squares are kept told: a long walk's, and what its portals lead to, in 2 MB. */
const KEPT_SQUARES = 2 ** 12;

/** The square of `CELL_SIDE` by `CELL_SIDE` rooms that `room` is in, walls being told by the square. */
export const squareHolding = ({ n, x, y }: Room): GridSquare => ({
  n,
  at: plotCellOf({ x, y }),
});

export const squareKey = ({ n, at: { x, y } }: GridSquare): string =>
  `${n}/${x}/${y}`;

/** Where in its square's kinds the kind of `wall` is. */
const placeOfWall = ({ across, x, y }: Wall): number => {
  const inSquare = (at: bigint): number => Number(at % BigInt(CELL_SIDE));
  return (
    2 * (inSquare(y) * CELL_SIDE + inSquare(x)) + (across === 'east' ? 0 : 1)
  );
};

function kindAt(place: number): WallKind {
  const kind = WALL_KINDS[place];
  if (kind === undefined) throw new RangeError(`No kind of wall ${place}`);
  return kind;
}

/**
 * The kinds of every wall named by a room of `square`, for a copy of the same
 * maze to be told: each its place in `WALL_KINDS`. What is no wall between two
 * rooms of the floor is left 0, never being asked about.
 */
export function wallsToTell(
  { cutKind }: Cutter,
  square: GridSquare,
): Uint8Array<ArrayBuffer> {
  const { n, at } = square;
  const corner = cornerOf(at);
  const kinds = new Uint8Array(2 * CELL_SIDE * CELL_SIDE);
  for (let i = 0; i < kinds.length; i += 1) {
    const room = i >> 1;
    const wall: Wall = {
      across: i % 2 === 0 ? 'east' : 'south',
      x: corner.x + BigInt(room % CELL_SIDE),
      y: corner.y + BigInt(Math.floor(room / CELL_SIDE)),
    };
    const far = farRoom(wall);
    if (!isRoom(n, far.x, far.y) || !isRoom(n, wall.x, wall.y)) continue;
    kinds[i] = WALL_KINDS.indexOf(cutKind(n, wall));
  }
  return kinds;
}

export type Told = Cutter & {
  /** Takes the walls of `square` as `wallsToTell` gave them of another copy of this very maze. */
  tell: (square: GridSquare, kinds: Uint8Array) => void;
  /** Whether the walls of `square` have been told, and so cost nothing to ask about. */
  isTold: (square: GridSquare) => boolean;
};

/**
 * `cutKind` answering from the squares told it, and working out for itself the
 * walls of any other: laying a floor where nothing of it is laid takes longer
 * than a frame, so a page has it done elsewhere ahead of who walks there.
 */
export function toldFirst({ cutKind }: Cutter): Told {
  const told = new Map<string, Uint8Array>();
  return {
    cutKind: (n, wall) => {
      assertWall(n, wall);
      const kinds = told.get(squareKey(squareHolding({ n, ...wall })));
      const kind = kinds?.[placeOfWall(wall)];
      return kind === undefined ? cutKind(n, wall) : kindAt(kind);
    },
    tell: (square, kinds) => {
      if (told.size >= KEPT_SQUARES) told.clear();
      told.set(squareKey(square), kinds);
    },
    isTold: (square) => told.has(squareKey(square)),
  };
}
