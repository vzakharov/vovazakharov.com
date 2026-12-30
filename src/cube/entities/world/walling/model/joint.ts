import { type Room, stepped, STEPS, wallAcross } from '../../room';
import { type Corner, halfAt, type Slants, turnedCorner } from '../../wall';

/**
 * Which way a wall runs from the middle of another, in eighths of a turn
 * clockwise from east, seen from above.
 */
type Way = number;

/** The hand of a wall, for whoever looks along it from the middle it runs from: on round clockwise from it, or back. */
export type Turn = 'clockwise' | 'back';

const EIGHTHS = 8;

/** Where the half of the wall on `side` of a room that ends at `corner` runs from that wall's middle. */
export const halfWay = (side: Corner, corner: Corner): Way =>
  (2 * side + (corner === side ? 2 : 6)) % EIGHTHS;

/** Where the slanted wall across `corner` of a room runs from the middle of `side`. */
export const slantWay = (side: Corner, corner: Corner): Way =>
  (2 * side + (corner === side ? 3 : 5)) % EIGHTHS;

/** Where walls run from the middle of the closed wall on `side` of `room`, null where no slanted one ends there. */
export function waysAt(
  slants: Slants,
  room: Room,
  side: Corner,
): readonly Way[] | null {
  const ends = [side, turnedCorner(side, 3)];
  const slanted = (from: Room, on: Corner): Way[] =>
    slants
      .cutsOf(from)
      .filter(({ corner }) => corner === on || corner === turnedCorner(on, 3))
      .map(({ corner }) => slantWay(on, corner));
  const ways = [
    ...slanted(room, side),
    ...slanted(stepped(room, STEPS[side]), turnedCorner(side, 2)),
  ];
  if (ways.length === 0) return null;
  const wall = wallAcross(room, STEPS[side]);
  return [
    ...ways,
    ...ends
      .filter((corner) => slants.stands(wall, halfAt(side, corner)))
      .map((corner) => halfWay(side, corner)),
  ];
}

/** How far round from `way`, clockwise or back, the next of `ways` is: a whole turn where it is alone. */
function roomBeside(ways: readonly Way[], way: Way, turn: Turn): number {
  const on = turn === 'clockwise' ? 1 : EIGHTHS - 1;
  return Math.min(
    ...ways.map((other) => (on * (other - way + EIGHTHS)) % EIGHTHS || EIGHTHS),
  );
}

/** The turn round a wall's middle that a post fills: past it the walls that meet there show their ends. */
const POSTED = 6;

/** Whether the walls that run `ways` from one point leave their ends to a post. */
export const isPosted = (ways: readonly Way[]): boolean =>
  ways.some((way) => roomBeside(ways, way, 'clockwise') >= POSTED);

/**
 * How far from the point the walls of `ways` meet at the face of the one that
 * runs `way` starts, on its side clockwise from it or back: where the next
 * wall's face crosses it, `half` being half the thickness of each. Below 0 the
 * face starts before the point, to meet the other round an outer corner.
 */
export function setBack(
  ways: readonly Way[],
  way: Way,
  turn: Turn,
  half: number,
): number {
  const between = roomBeside(ways, way, turn);
  return between >= POSTED ? 0 : half / Math.tan((between * Math.PI) / EIGHTHS);
}
