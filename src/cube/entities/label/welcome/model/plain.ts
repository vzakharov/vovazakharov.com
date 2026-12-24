import {
  bounds,
  isLoop,
  LATIN,
  type Polyline,
  strokes,
} from '@/cube/shared/lettering';
import { shortTurn } from '@/cube/shared/lib/turn';
import type { Spot } from '@/cube/shared/matchbox-label';

import { disc, polar, set, type Shape, stroke } from '../../shape';

/** The least a line turns by, in radians, for a corner to be printed there. */
const TURNS = 0.2;

/** The most it turns by for the strokes that meet there to fill the corner; past it a dot does. */
const MITRED = 1.7;

const wayOf = ([x0, y0]: Spot, [x1, y1]: Spot): number =>
  Math.atan2(y1 - y0, x1 - x0);

/** How far off straight ahead a line coming by `before` goes on by `after`, 0 to half a turn. */
const turnOf = (before: number, after: number): number =>
  Math.abs(shortTurn(after - before));

/** `line` by the points it turns at alone, a curve by as few as still look round. */
function cornered(line: Polyline): Polyline {
  const kept: Spot[] = [];
  for (const [i, at] of line.entries()) {
    const [last, next] = [kept.at(-1), line[i + 1]];
    if (
      last === undefined ||
      next === undefined ||
      turnOf(wayOf(last, at), wayOf(at, next)) >= TURNS
    )
      kept.push(at);
  }
  return kept;
}

/** `line` drawn by a pen `wide` across, its ends square and its corners filled. */
function inked(line: Polyline, wide: number): Shape {
  const points = cornered(line);
  const isRound = isLoop(line);
  const last = points.length - 1;
  /** How much the line turns at point `i`, null at an end of it. */
  const turnAt = (i: number): number | null => {
    const before = points[isRound && i === 0 ? last - 1 : i - 1];
    const [at, after] = [points[i], points[isRound && i === last ? 1 : i + 1]];
    return before === undefined || at === undefined || after === undefined
      ? null
      : turnOf(wayOf(before, at), wayOf(at, after));
  };
  /** How far past point `i` the strokes that meet there run. */
  const past = (i: number): number => {
    const turn = turnAt(i);
    if (turn === null) return wide / 2;
    return turn > MITRED ? 0 : (wide / 2) * Math.tan(turn / 2);
  };
  return points.flatMap((to, i) => {
    const dot = (turnAt(i) ?? 0) > MITRED ? disc(to, wide / 2) : [];
    const from = points[i - 1];
    if (from === undefined) return dot;
    const way = wayOf(from, to);
    return [
      ...dot,
      ...stroke(polar(-past(i - 1), way, from), polar(past(i), way, to), wide),
    ];
  });
}

/** How wide a stroke is, of the height of the capitals. */
const PEN = 0.18;

/** `text` in Latin capitals one high, and where it begins and ends. */
function lined(text: string) {
  const lines = strokes(text, LATIN);
  const [left, , right] = bounds(lines);
  return { shape: lines.flatMap((line) => inked(line, PEN)), left, right };
}

/** `text` in Latin capitals `high`, on one line about the middle of a label, `up` it. */
export function plainly(text: string, high: number, up: number): Shape {
  const { shape, left, right } = lined(text);
  return set(shape, {
    at: [(-high * (left + right)) / 2, up - high / 2],
    size: high,
  });
}

/** How far a line of a signature leans over, of its height. */
const LEANS = 0.22;

/** How long a signature's dash is, and how far before its first letter, of the letters' height. */
const DASH = { long: 1.1, off: 0.55 };

/** `text` as a signature: as `plainly` sets it, but leaning as if by hand, after a dash, and ending at `end`. */
export function signed(text: string, high: number, [end, up]: Spot): Shape {
  const { shape, left, right } = lined(text);
  const from = left - DASH.off;
  const dash = stroke([from - DASH.long, 0.5], [from, 0.5], PEN);
  const leaning = [...dash, ...shape].map((patch) =>
    patch.map(([x, y]): Spot => [x + LEANS * (y - 0.5), y]),
  );
  return set(leaning, { at: [end - high * right, up - high / 2], size: high });
}
