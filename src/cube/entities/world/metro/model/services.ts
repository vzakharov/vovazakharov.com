import { CELL_SIDE, type Lenses } from '../../floor';
import {
  type Crossroads,
  legBy,
  lengthBetween,
  REGION,
  type Spot,
  wholeLine,
  type WithSideDice,
} from '../../line';
import type { Room } from '../../room';
import { type Lines, type Service, servicing, sidingDice } from '../../train';
import { asCell, METRO_FLOOR, metroRoomAt, placeOfMetroRoom } from './rooms';

export type WithServices = WithSideDice & {
  /** The numbers of the lines that run by a room, the nearest first: none on any floor but the metro's. */
  linesBy: (room: Room) => readonly number[];
  /** Lays the line of a number and all that says where its trains are, a stretch at a time; null for a number no line has. */
  layingLine: (number: number) => Generator<undefined, Service | null>;
};

/**
 * How near a border of the floor's regions a place is for the line there to run
 * by it, in rooms before the floor is bent: more than can be heard over, with
 * what a track strays from its border and the bends stretch.
 */
const BY_BORDER = 48;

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

export function metroServices(lines: Lines, lens: Lenses): WithServices {
  const { towns } = lines;

  /** Where a room is before its floor is bent. */
  function unbent(room: Room): Spot {
    const [x, y] = placeOfMetroRoom(metroRoomAt(room));
    const square: Spot = [Math.floor(x / CELL_SIDE), Math.floor(y / CELL_SIDE)];
    const [west, north] = [square[0] * CELL_SIDE, square[1] * CELL_SIDE];
    const [u, v] = lens.lensed(lens.lensAt(METRO_FLOOR, asCell(square)), [
      x + 0.5 - west,
      y + 0.5 - north,
    ]);
    return [west + u, north + v];
  }

  function linesBy(room: Room): readonly number[] {
    if (room.n !== METRO_FLOOR) return [];
    const at = unbent(room);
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
