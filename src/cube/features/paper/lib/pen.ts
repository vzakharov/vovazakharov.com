import { pick } from '@/kernel/shared/lib/collections';

import { clamp, lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import {
  type Drawing,
  type Inked,
  JOTTED_ON,
  MOST_JOTTED,
  pointsIn,
  type Stroke,
} from '@/cube/shared/backend-protocol';

/** Where the pen was, in the sheet's units, and when. */
export type Spot = Point & Pick<Event, 'timeStamp'>;

/**
 * How often a moving pen leaves a point, in ms. A stroke keeps no times, so its
 * points being a beat apart is what tells the ink how fast the pen went.
 */
const BEAT = 50;

/** How far a pen goes, at the least, before its beat leaves a point: the spacing of the slowest strokes. */
export const SLOWEST = 5;

/** How far, in units, a stroke's points may cut a bend short. */
export const TOLERANCE = 1.4;

/**
 * How far, in units, the pen trails the hand: on a string this long, which takes
 * the hand's shake and a mouse's whole pixels out of the line.
 */
const STRING = 2;

/** Two points nearer than this are one. */
const SAME = 1.5;

/** A stroke being drawn: what there is of it, which stays as it is, and where the pen went from its last point on. */
export type Pass = Stroke & { since: readonly [Spot, ...Spot[]] };

const between = (a: Point, b: Point): number =>
  Math.hypot(b.x - a.x, b.y - a.y);

/** How far `spot` lies off the straight way from `a` to `b`. */
function offWay(spot: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = dx * dx + dy * dy;
  const along =
    length === 0
      ? 0
      : clamp(((spot.x - a.x) * dx + (spot.y - a.y) * dy) / length, 0, 1);
  return between(spot, { x: a.x + dx * along, y: a.y + dy * along });
}

/** The spots of `way`, its ends left out, that hold its shape within `cut`: Ramer, Douglas and Peucker's. */
export function bends<S extends Point>(way: readonly S[], cut: number): S[] {
  const first = way[0];
  const last = way.at(-1);
  if (first === undefined || last === undefined) return [];
  let widest = cut;
  let turn: S | undefined;
  let at = 0;
  for (const [index, spot] of way.entries()) {
    const off = offWay(spot, first, last);
    if (off > widest) [widest, turn, at] = [off, spot, index];
  }
  return turn === undefined
    ? []
    : [...bends(way.slice(0, at + 1), cut), turn, ...bends(way.slice(at), cut)];
}

/** `points` and those of `spots` after them, in the sheet's whole units. */
function laid(points: readonly number[], spots: readonly Spot[]): number[] {
  const all = [...points];
  for (const spot of spots) {
    const x = clamp(Math.round(spot.x), 0, JOTTED_ON.wide);
    const y = clamp(Math.round(spot.y), 0, JOTTED_ON.tall);
    const [lastX, lastY] = all.slice(-2);
    const isNew =
      lastX === undefined ||
      lastY === undefined ||
      between({ x: lastX, y: lastY }, { x, y }) >= SAME;
    if (isNew) all.push(x, y);
  }
  return all;
}

/** `pen` put to the sheet at `spot`. */
export const touched = (pen: Inked, spot: Spot): Pass => ({
  ...pick(pen, 'kind', 'ink'),
  points: laid([], [spot]),
  since: [spot],
});

/** `pass` with the hand moved on to `to`, and the pen after it. */
export function moved(pass: Pass, to: Spot): Pass {
  const { points, since } = pass;
  const [from] = since;
  const pen = since.at(-1) ?? from;
  const apart = between(pen, to);
  if (apart <= STRING) return pass;
  const share = 1 - STRING / apart;
  const spot = {
    ...to,
    x: lerp(pen.x, to.x, share),
    y: lerp(pen.y, to.y, share),
  };
  const way: Pass['since'] = [...since, spot];
  if (spot.timeStamp - from.timeStamp < BEAT) return { ...pass, since: way };
  const shape = bends(way, TOLERANCE);
  return shape.length === 0 && between(from, spot) < SLOWEST
    ? { ...pass, since: way }
    : { ...pass, points: laid(points, [...shape, spot]), since: [spot] };
}

/** The stroke `pass` makes with the pen lifted where it is. */
export const lifted = ({ points, since, ...pen }: Pass): Stroke => ({
  ...pen,
  points: laid(points, [...bends(since, TOLERANCE), ...since.slice(-1)]),
});

/** Whether `point` is on the sheet. */
export const isOnSheet = ({ x, y }: Point): boolean =>
  x >= 0 && x <= JOTTED_ON.wide && y >= 0 && y <= JOTTED_ON.tall;

/** The share of the way from `from`, between 0 and `end`, to `to` that is between them too. */
const shareWithin = (from: number, to: number, end: number): number =>
  to < 0 ? from / (from - to) : to > end ? (end - from) / (to - from) : 1;

/** Where the straight way from `on`, a spot of the sheet, to `off`, one past its edge, leaves it. */
export function leaving(on: Spot, off: Spot): Spot {
  const share = Math.min(
    shareWithin(on.x, off.x, JOTTED_ON.wide),
    shareWithin(on.y, off.y, JOTTED_ON.tall),
  );
  return {
    x: lerp(on.x, off.x, share),
    y: lerp(on.y, off.y, share),
    timeStamp: lerp(on.timeStamp, off.timeStamp, share),
  };
}

/** How many more points the sheet with `drawing` on it has room for: none once it is `MOST_JOTTED` in either way. */
export const roomLeft = (drawing: Drawing): number =>
  drawing.length >= MOST_JOTTED.strokes
    ? 0
    : MOST_JOTTED.points - pointsIn(drawing);

/** `drawing` with `stroke` drawn last, as much of it as there is room for. */
export function added(drawing: Drawing, stroke: Stroke): Drawing {
  const most = roomLeft(drawing) * 2;
  if (most === 0) return drawing;
  const { points } = stroke;
  return [
    ...drawing,
    points.length > most
      ? { ...stroke, points: points.slice(0, most) }
      : stroke,
  ];
}
