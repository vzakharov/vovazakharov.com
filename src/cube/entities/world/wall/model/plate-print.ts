/**
 * What is printed on a door's number plate, which is blank on most: shapes on
 * the plate, in metres right and up of its middle as one reading it sees them.
 */
import {
  BOARD_NIB,
  measure,
  placedAt,
  type Point,
  scriptOf,
  scriptOfLine,
  strokes,
} from '@/cube/shared/lettering';

import type { DoorWall } from '../../room';
import { RESTROOM_SIGN } from './restroom-sign';

/** Four corners, counterclockwise. */
type Shape = readonly [Point, Point, Point, Point];
export type Print = readonly Shape[];

/** How big the `RESTROOM_SIGN` is: so small that only one near the door makes it out. */
const GLYPH_SIDE = 0.06;

/** The print on a restroom's door. */
export const RESTROOM_PRINT: Print = (() => {
  const { side, parts } = RESTROOM_SIGN;
  const at = (across: number, under: number): Point => [
    (across / side - 0.5) * GLYPH_SIDE,
    (0.5 - under / side) * GLYPH_SIDE,
  ];
  return parts.flatMap((lines) =>
    lines.slice(1).flatMap(([down, from, to], nth): Shape[] => {
      const above = lines[nth];
      if (above === undefined) return [];
      const [top, topFrom, topTo] = above;
      return [[at(from, down), at(to, down), at(topTo, top), at(topFrom, top)]];
    }),
  );
})();

/** What a door to a backroom says, a word a line, and how high up the plate each stands. */
const STAFF_SAYS = [
  ['PERSONNEL', 0.006],
  ['ONLY', -0.023],
] as const;
/** How high its capitals are. */
const STAFF_CAP = 0.017;

/** The stroke from one point to another as a shape, as wide as `nib` and as much past both, so that two of a letter meet. */
function stroked([ax, ay]: Point, [bx, by]: Point, nib: number): Shape {
  const long = Math.hypot(bx - ax, by - ay) || 1;
  const [u, v] = [
    ((bx - ax) * nib) / (2 * long),
    ((by - ay) * nib) / (2 * long),
  ];
  return [
    [ax - u + v, ay - v - u],
    [bx + u + v, by + v - u],
    [bx + u - v, by + v + u],
    [ax - u - v, ay - v + u],
  ];
}

/** The print on the door in a wall that is for the staff alone, in the floor's script as it is on that door. */
export function staffPrint(wall: DoorWall): Print {
  const at = [wall.x, wall.y, wall.isEast].join('/');
  const door = scriptOf(wall.n, `staff/${at}`);
  return STAFF_SAYS.flatMap(([word, up]) => {
    const script = scriptOfLine(door, word);
    const from = (-measure(word, script) * STAFF_CAP) / 2;
    return placedAt(strokes(word, script), STAFF_CAP, from).flatMap((line) =>
      line.slice(1).flatMap(([x, y], nth) => {
        const before = line[nth];
        return before === undefined
          ? []
          : [
              stroked(
                [before[0], before[1] + up],
                [x, y + up],
                STAFF_CAP * BOARD_NIB,
              ),
            ];
      }),
    );
  });
}
