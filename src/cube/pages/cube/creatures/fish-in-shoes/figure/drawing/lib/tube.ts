import {
  cross,
  dot,
  loft,
  minus,
  plus,
  type Quad,
  type Ring,
  type Room,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import type { Penned, Placing } from './patch';

/** What a tube is drawn in, how round it is, and half how thick it is at each of its points. */
type Drawn = Penned & {
  /** How many flat faces it has round it. */
  flats: number;
  half: (at: number) => number;
};

/** `points` without any that is where the one before it is, which there is no way between. */
const apart = (points: readonly Vec3[]): Vec3[] =>
  points.filter((point, at) => {
    const before = points[at - 1];
    return before === undefined || Math.hypot(...minus(point, before)) > 0.05;
  });

/**
 * A pen's line through the drawing's `points`, as round as it is thick, its ends
 * rounded off: `place` has each of them in the room.
 */
export function tube(
  room: Room,
  points: readonly Vec3[],
  { pen: paint, flats, half }: Drawn,
  place: Placing,
): Quad[] {
  const line = apart(points);
  const [first, second] = [line[0], line[1]];
  if (first === undefined || second === undefined) return [];
  const wayAt = (at: number): Vec3 =>
    unit(
      minus(
        line[Math.min(at + 1, line.length - 1)] ?? first,
        line[Math.max(at - 1, 0)] ?? first,
      ),
    );
  // What is aside of a line is carried along it, so that the tube never twists.
  let aside = unit(
    cross(wayAt(0), Math.abs(wayAt(0)[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0]),
  );
  const ringAt = (centre: Vec3, way: Vec3, wide: number): Ring => {
    const middle = place(centre);
    const over = cross(way, aside);
    return {
      centre: middle,
      wide: minus(place(plus(centre, times(aside, wide))), middle),
      thick: minus(place(plus(centre, times(over, wide))), middle),
    };
  };
  const rings = line.flatMap((point, at): Ring[] => {
    const way = wayAt(at);
    aside = unit(minus(aside, times(way, dot(aside, way))));
    const wide = half((at / (line.length - 1)) * (points.length - 1));
    const ring = ringAt(point, way, wide);
    const isLast = at === line.length - 1;
    if (at > 0 && !isLast) return [ring];
    const end = times(way, isLast ? wide : -wide);
    const round = [
      ringAt(plus(point, times(end, 0.7)), way, 0.7 * wide),
      ringAt(plus(point, end), way, 0.06 * wide),
    ];
    return isLast ? [ring, ...round] : [...round.toReversed(), ring];
  });
  return loft(rings, room, { surface: 'paper', paint, sides: flats });
}
