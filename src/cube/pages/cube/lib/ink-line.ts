import type { WithWidth } from '@/kernel/shared/typings';

import { clamp01, lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import type { Stroke } from '@/cube/shared/backend-protocol';

import type { Hopping, Nib } from './ink-nibs';
import { inkRolls } from './ink-rolls';
import { SLOWEST, TOLERANCE } from './pen';

/** The spacing of points past which a pen goes no faster. */
const FASTEST = 110;
/** The farthest apart, in the sheet's units, two points are for a line to go through places a nib's own hop apart between them. */
const CLOSE = 80;

/** A place of the line: where, which way is across it, and how wide and how full of ink it is. */
export type Place = Point &
  WithWidth & {
    acrossX: number;
    acrossY: number;
    haste: number;
    flow: number;
  };

/** How a line is laid on a canvas: with what, in hops no shorter than its nib's, and how many times its own width it is. */
export type Laid = Hopping & { nib: Nib; bold: number };

/** The points of a stroke, one after another, each a new place. */
export const placesOf = ({ points }: Stroke): Point[] =>
  Array.from({ length: points.length / 2 }, (_, i) => ({
    x: points[i * 2] ?? 0,
    y: points[i * 2 + 1] ?? 0,
  })).filter(
    ({ x, y }, i, all) => i === 0 || x !== all[i - 1]?.x || y !== all[i - 1]?.y,
  );

const length = ({ x, y }: Point): number => Math.hypot(x, y);
const way = (a: Point, b: Point): Point => ({ x: b.x - a.x, y: b.y - a.y });

/** How far apart point `i` of `points` and the next are; null past the ends. */
function spacing(points: readonly Point[], i: number): number | null {
  const [a, b] = [points[i], points[i + 1]];
  if (a === undefined || b === undefined) return null;
  const own = length(way(a, b));
  // The last stretch is cut short by the pen lifting, not by its slowing.
  return i > 0 && i + 2 === points.length
    ? Math.max(own, spacing(points, i - 1) ?? 0)
    : own;
}

/** How fast the pen went at point `i` of `points`, 0 to 1, by how far from it those beside it are. */
export function hasteAt(points: readonly Point[], i: number): number {
  const after = spacing(points, i);
  const before = spacing(points, i - 1) ?? after ?? 0;
  const mean = (before + (after ?? before)) / 2;
  return clamp01(
    Math.log(Math.max(mean, SLOWEST) / SLOWEST) / Math.log(FASTEST / SLOWEST),
  );
}

/** Which way the line goes through point `i` of `points`: as those beside it lie, the nearer telling more. */
function headingAt(points: readonly Point[], i: number): Point {
  const [last, here, next] = [points[i - 1], points[i], points[i + 1]];
  const came = last && here ? way(last, here) : null;
  const goes = here && next ? way(here, next) : null;
  const [a, b] = [came ?? goes, goes ?? came];
  if (a === null || b === null) return { x: 0, y: 0 };
  const [far, near] = [length(a), length(b)];
  return {
    x: ((a.x / far) * near + (b.x / near) * far) / (far + near),
    y: ((a.y / far) * near + (b.y / near) * far) / (far + near),
  };
}

/**
 * `heading` as a stretch along `chord` takes it, in lengths of it. The pen left
 * no bend out of a stretch that strays far from its chord, so a heading that
 * would is a corner's, and the more so the less it turns the line.
 */
function heldTo(heading: Point, chord: Point): Point {
  const long = length(chord);
  const along = (heading.x * chord.x + heading.y * chord.y) / long;
  const askew = (heading.y * chord.x - heading.x * chord.y) / long;
  const held = Math.min(1, (8 * TOLERANCE) / (Math.abs(askew) * long)) ** 2;
  const [on, off] = [1 - (1 - along) * held, askew * held];
  return {
    x: chord.x * on - chord.y * off,
    y: chord.y * on + chord.x * off,
  };
}

/** The places of the line from point `i` of `points` to the next. */
export function placesFrom(
  points: readonly Point[],
  i: number,
  { nib, hop, bold }: Laid,
): Place[] {
  const { wide, varies, tapers } = nib;
  const [a, b] = [points[i], points[i + 1]];
  if (a === undefined || b === undefined) return [];
  const chord = way(a, b);
  const out = heldTo(headingAt(points, i), chord);
  const into = heldTo(headingAt(points, i + 1), chord);
  const haste = [hasteAt(points, i), hasteAt(points, i + 1)] as const;
  const flow = [inkRolls.at.at(a).flow, inkRolls.at.at(b).flow] as const;
  const lifts = i + 2 === points.length ? haste[1] : 0;
  const steps = Math.min(
    Math.ceil(CLOSE / nib.hop),
    Math.ceil(length(chord) / hop),
  );
  return Array.from({ length: steps + 1 }, (_, k): Place => {
    const t = k / steps;
    const s = 1 - t;
    // Hermite's curve, and its slope.
    const along = (from: number, to: number, m: number, n: number): number =>
      from * (1 + 2 * t) * s * s +
      to * t * t * (3 - 2 * t) +
      m * t * s * s -
      n * t * t * s;
    const slope = (from: number, to: number, m: number, n: number): number =>
      6 * t * s * (to - from) + m * s * (1 - 3 * t) + n * t * (3 * t - 2);
    const dx = slope(a.x, b.x, out.x, into.x);
    const dy = slope(a.y, b.y, out.y, into.y);
    const per = Math.hypot(dx, dy) || 1;
    const fast = lerp(haste[0], haste[1], t);
    const full = lerp(flow[0], flow[1], t);
    return {
      x: along(a.x, b.x, out.x, into.x),
      y: along(a.y, b.y, out.y, into.y),
      acrossX: -dy / per,
      acrossY: dx / per,
      width:
        bold *
        lerp(wide.slow, wide.fast, fast) *
        (1 + varies * full) *
        (1 - tapers * lifts * t),
      haste: clamp01(fast + 0.4 * lifts * t),
      flow: full,
    };
  });
}

/** The nib at `place` turned `angle` radians out of the way, and back to it step by step. */
function turning(place: Place, angle: number, hop: number): Place[] {
  const steps = Math.ceil((Math.abs(angle) * place.width) / 2 / hop);
  return Array.from({ length: steps }, (_, k): Place => {
    const [cos, sin] = [
      Math.cos(angle * (1 - k / steps)),
      Math.sin(angle * (1 - k / steps)),
    ];
    return {
      ...place,
      acrossX: place.acrossX * cos - place.acrossY * sin,
      acrossY: place.acrossX * sin + place.acrossY * cos,
    };
  });
}

/** The angle, in radians, from the way a line leaves point `i` of `points` back to the way it came there; null at its ends. */
function turnAt(points: readonly Point[], i: number): number | null {
  const [last, here, next] = [points[i - 1], points[i], points[i + 1]];
  if (last === undefined || here === undefined || next === undefined) {
    return null;
  }
  const heading = headingAt(points, i);
  const came = heldTo(heading, way(last, here));
  const goes = heldTo(heading, way(here, next));
  return Math.atan2(
    goes.x * came.y - goes.y * came.x,
    goes.x * came.x + goes.y * came.y,
  );
}

/** The places a line goes through left of its middle, and those right of it. */
export type Sides = Record<'left' | 'right', readonly Place[]>;

/**
 * The places of the line from point `i` of `points` to the next as a nib that
 * does not roll is dragged through them: round the line's ends, half of the way
 * on either side, and round the outside of a corner.
 */
export function draggedFrom(
  points: readonly Point[],
  i: number,
  laid: Laid,
): Sides {
  const places = placesFrom(points, i, laid);
  const [start, end] = [places[0], places.at(-1)];
  if (start === undefined || end === undefined) return { left: [], right: [] };
  const turn = turnAt(points, i);
  const isLast = i + 2 === points.length;
  const through = (side: -1 | 1): Place[] => {
    const quarter = (side * Math.PI) / 2;
    const comes = turn === null ? quarter : turn * side > 0 ? turn : 0;
    return [
      ...turning(start, comes, laid.hop),
      ...places,
      ...(isLast ? turning(end, -quarter, laid.hop).toReversed() : []),
    ];
  };
  return { left: through(-1), right: through(1) };
}

/** The nib put down at `point` and turned all the way round there. */
export function dabAt(point: Point, { nib, hop, bold }: Laid): Place[] {
  const { flow } = inkRolls.at.at(point);
  const width = nib.wide.slow * bold;
  const still = { ...point, width, acrossX: 0, acrossY: 1, haste: 0, flow };
  return [...turning(still, 2 * Math.PI, hop), still];
}
