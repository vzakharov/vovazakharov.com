import { type Board, isToPoint, type Pull } from '../../../design';

/** Quarter turns from down that each pull begins at; of one to a point, half a turn is away from it. */
const FIRST_TURNS: Record<Pull, number> = {
  none: 0,
  down: 0,
  left: 1,
  right: 3,
  centre: 0,
  out: 2,
  player: 0,
};

export const firstTurn = (pull: Pull): number => FIRST_TURNS[pull];

/**
 * The way down, in quarter turns, where the point it goes to is `(dx, dy)` off:
 * along the longer of the two; null where that is less than a cell.
 */
export function quarterTo(
  dx: number,
  dy: number,
  isAway: boolean,
): number | null {
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
  if (!isAway && ax < 1 && ay < 1) return null;
  if (ax >= ay) return dx > 0 === isAway ? 1 : 3;
  return dy > 0 === isAway ? 2 : 0;
}

/** How high `cell` lies, in cells above the lowest there are, while the pull is at its `turn`. */
export function heightIn(
  { wide, tall }: Board,
  pull: Pull,
  turn: number,
  cell: number,
): number {
  const x = cell % wide;
  const y = Math.floor(cell / wide);
  if (isToPoint(pull)) {
    const ring = Math.max(
      Math.floor(Math.abs(wide / 2 - x - 0.5)),
      Math.floor(Math.abs(tall / 2 - y - 0.5)),
    );
    const most = Math.floor((Math.max(wide, tall) - 1) / 2);
    return turn === 2 ? most - ring : ring;
  }
  if (turn % 2 === 0) return turn === 0 ? tall - 1 - y : y;
  return turn === 1 ? x : wide - 1 - x;
}

/**
 * The cells of the square ring `ring` round the middle, from its upper left
 * corner round; `-1` for those that are off the board.
 */
function ringOf({ wide, tall }: Board, ring: number): number[] {
  const [left, top] = [wide, tall].map(
    (span) => Math.ceil(span / 2) - 1 - ring,
  );
  const [x0, y0] = [left ?? 0, top ?? 0];
  const [x1, y1] = [wide - 1 - x0, tall - 1 - y0];
  const cells: number[] = [];
  const see = (x: number, y: number): void => {
    const isOn = x >= 0 && y >= 0 && x < wide && y < tall;
    cells.push(isOn ? y * wide + x : -1);
  };
  for (let x = x0; x <= x1; x += 1) see(x, y0);
  for (let y = y0 + 1; y <= y1; y += 1) see(x1, y);
  if (y1 > y0) for (let x = x1 - 1; x >= x0; x -= 1) see(x, y1);
  if (x1 > x0) for (let y = y1 - 1; y > y0; y -= 1) see(x0, y);
  return cells;
}

/** The cells of one height side by side, those of each height a list, the lowest first. */
export type Levels = ReadonlyArray<readonly number[]>;

/** The levels at each quarter turn of the pull; at those it never is at, none. */
export function levelsOf(board: Board, pull: Pull): readonly Levels[] {
  const { wide, tall } = board;
  if (isToPoint(pull)) {
    const most = Math.floor((Math.max(wide, tall) - 1) / 2);
    const rings = Array.from({ length: most + 1 }, (_, n) => ringOf(board, n));
    return [rings, [], rings.toReversed(), []];
  }
  const rows = Array.from({ length: tall }, (_, y) =>
    Array.from({ length: wide }, (_cell, x) => y * wide + x),
  );
  const columns = Array.from({ length: wide }, (_, x) =>
    Array.from({ length: tall }, (_cell, y) => y * wide + x),
  );
  return [rows.toReversed(), columns, rows, columns.toReversed()];
}

/**
 * Lines of cells one above another, each from the highest to the lowest, side
 * by side as far as they go down the same way.
 */
export type Flank = ReadonlyArray<readonly number[]>;

/**
 * At each quarter turn of the pull, what a heap may be laid in inside the
 * board's edge, as lines that go down.
 */
export function flanksOf(
  board: Board,
  pull: Pull,
): ReadonlyArray<readonly Flank[]> {
  const { wide, tall } = board;
  return [0, 1, 2, 3].map((turn) => {
    const flanks = new Map<number, Map<number, number[]>>();
    for (let y = 1; y < tall - 1; y += 1) {
      for (let x = 1; x < wide - 1; x += 1) {
        const way = isToPoint(pull)
          ? quarterTo(wide / 2 - x - 0.5, tall / 2 - y - 0.5, turn === 2)
          : turn;
        if (way === null) continue;
        const across = way % 2 === 0 ? x : y;
        const flank = flanks.get(way) ?? new Map<number, number[]>();
        const line = flank.get(across) ?? [];
        line.push(y * wide + x);
        flanks.set(way, flank.set(across, line));
      }
    }
    const heightOf = (cell: number) => heightIn(board, pull, turn, cell);
    return [...flanks.values()].map((flank) =>
      [...flank.values()].map((line) =>
        line.toSorted((one, other) => heightOf(other) - heightOf(one)),
      ),
    );
  });
}
