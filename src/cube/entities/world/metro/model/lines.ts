import { CELL_SIDE, type GridSquare, type Lenses } from '../../floor';
import {
  type Crossroads,
  legBy,
  lengthBetween,
  REGION,
  type Spot,
  wholeLine,
  type WithSideDice,
} from '../../line';
import type { Cell } from '../../room';
import { type Lines, type Service, servicing, sidingDice } from '../../train';
import { METRO_FLOOR } from './rooms';

export type WithLines = WithSideDice & {
  /** The numbers of the lines that run by a square of rooms, the nearest first: none on any floor but the metro's. */
  linesBy: (square: GridSquare) => readonly number[];
  /** Lays the line of a number and all that says where its trains are, a stretch at a time; null for a number no line has. */
  layingLine: (number: number) => Generator<undefined, Service | null>;
};

/**
 * How near a border of the floor's regions a square is for the line there to
 * run by it, in rooms before the floor is bent: more than can be seen or heard
 * over, with what a track strays from its border and the bends press together.
 */
const BY_BORDER = REGION;

/** How far a place is from the border that goes east of a crossroads, or south. */
function awayFrom(
  [i, j]: Crossroads,
  isUpright: boolean,
  [x, y]: Spot,
): number {
  const [along, off] = isUpright
    ? [y - j * REGION, x - i * REGION]
    : [x - i * REGION, y - j * REGION];
  const past = Math.max(0, -along, along - REGION);
  return lengthBetween([past, off], [0, 0]);
}

export function metroLines(lines: Lines, lens: Lenses): WithLines {
  const { towns } = lines;

  /** Where the middle of a square is before its floor is bent. */
  function unbent(cell: Cell): Spot {
    const middle = CELL_SIDE / 2;
    const [u, v] = lens.lensed(lens.lensAt(METRO_FLOOR, cell), [
      middle,
      middle,
    ]);
    return [Number(cell.x) * CELL_SIDE + u, Number(cell.y) * CELL_SIDE + v];
  }

  function linesBy({ n, at: cell }: GridSquare): readonly number[] {
    if (n !== METRO_FLOOR) return [];
    const at = unbent(cell);
    const [i, j] = [Math.floor(at[0] / REGION), Math.floor(at[1] / REGION)];
    const about = [-1, 0, 1];
    const borders = about
      .flatMap((di) => about.map((dj): Crossroads => [i + di, j + dj]))
      .flatMap((from) =>
        [false, true].map((isUpright) => ({
          from,
          isUpright,
          away: awayFrom(from, isUpright, at),
        })),
      )
      .filter(({ away }) => away < BY_BORDER)
      .toSorted((one, other) => one.away - other.away);
    const numbers = borders.flatMap(({ from, isUpright }) => {
      const leg = legBy(towns, from, isUpright);
      return leg === null ? [] : [wholeLine(towns, leg).number];
    });
    return [...new Set(numbers)];
  }

  return {
    linesBy,
    layingLine: (number) => servicing(lines, number),
    sideOf: sidingDice(lines),
  };
}
