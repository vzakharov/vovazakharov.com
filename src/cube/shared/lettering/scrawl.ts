import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { mapped, type Point, type Polyline } from './polyline';

const Scrawl = roll.struct({
  hand: roll.over(
    roll.key({ hand: roll.int }),
    roll.struct({
      slant: roll.normal(),
      shake: roll.over(
        roll.key({ x: roll.int, y: roll.int }),
        roll.struct({ dx: roll.normal(), dy: roll.normal() }),
      ),
    }),
  ),
});

const rolled = rollWith(Scrawl, (path) =>
  pathHash('0')(`cube/lettering/scrawl/${path}`),
);

/** The side of a cell of the shake's lattice, in em. */
const CELL = 0.35;
/** How far the shake moves a point at one deviation, in em. */
const SHAKE = 0.05;
/** How far a hand leans at one deviation: x moved per em up. */
const SLANT = 0.1;

/** `t` eased at both ends, so the shake has no crease along a lattice line. */
const eased = (t: number): number => t * t * (3 - 2 * t);

/**
 * `lines` as hand `hand` scrawls them: leaning as the hand does, and every
 * point moved by a shake that varies smoothly over the line, so neighbouring
 * points move together and a stroke wavers rather than frays. The shake is
 * fixed in place: the same hand scrawls the same letter at the same spot the
 * same way, so re-lettering a line with one character changed leaves the
 * others as they were.
 */
export function scrawled(lines: readonly Polyline[], hand: number): Polyline[] {
  const { slant, shake } = rolled.hand.at({ hand });
  return mapped(lines, ([x, y]): Point => {
    const [u, v] = [x / CELL, y / CELL];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [s, t] = [eased(u - i), eased(v - j)];
    const at = (di: number, dj: number) => shake.at({ x: i + di, y: j + dj });
    const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
    const blend = (key: 'dx' | 'dy'): number =>
      (a[key] * (1 - s) + b[key] * s) * (1 - t) +
      (c[key] * (1 - s) + d[key] * s) * t;
    return [
      x + y * slant * SLANT + blend('dx') * SHAKE,
      y + blend('dy') * SHAKE,
    ];
  });
}
