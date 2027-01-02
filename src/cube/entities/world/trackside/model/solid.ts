import type { Vec3 } from '@/gpu/shared/view';

import { type Convex, convexSides, type Segment } from '../../footing';
import {
  face,
  type InRoom,
  type InRoomOf,
  type Quad,
  type Stuff,
  UP,
} from '../../room';

/** What a thing is made of, and the room it is in. */
export type Made = Stuff & InRoomOf;

const raisedTo = ({ u, v }: InRoom, up: number): Vec3 => [u, up, v];

/** `shape` lying at height `up`, in as few quads as cover it. */
export function lying(shape: Convex, up: number, made: Made): Quad[] {
  const [first, ...rest] = shape;
  const quads: Quad[] = [];
  for (let nth = 0; nth + 1 < rest.length; nth += 2) {
    const [a, b] = [rest[nth], rest[nth + 1]];
    if (first === undefined || a === undefined || b === undefined) break;
    const c = rest[nth + 2] ?? b;
    quads.push({
      // Counter-clockwise as seen from above, which a shape's corners are not.
      corners: [
        raisedTo(c, up),
        raisedTo(b, up),
        raisedTo(a, up),
        raisedTo(first, up),
      ],
      normal: UP,
      ...made,
    });
  }
  return quads;
}

/** The upright face over `line` from `low` to `high` that faces its right, or its left. */
export function upright(
  { a, b }: Segment,
  [low, high]: readonly [number, number],
  isRight: boolean,
  { room, surface, paint }: Made,
): Quad {
  const along: Vec3 = [b.u - a.u, 0, b.v - a.v];
  const up: Vec3 = [0, high - low, 0];
  const corner = raisedTo(a, low);
  return isRight
    ? face(corner, along, up, room, surface, paint)
    : face(corner, up, along, room, surface, paint);
}

/** What stands over `shape` from `low` to `high`: its top, and its sides, or those of them asked for. */
export const blockOver = (
  shape: Convex,
  reach: readonly [low: number, high: number],
  made: Made,
  sides: readonly number[] | null = null,
): Quad[] => [
  ...lying(shape, reach[1], made),
  ...convexSides(shape).flatMap((side, nth) =>
    sides === null || sides.includes(nth)
      ? [upright(side, reach, false, made)]
      : [],
  ),
];
