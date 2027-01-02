import type { InRoom } from '../../room';

/**
 * A flat shape with no hollow in it, its corners in turn, clockwise as seen
 * from above: each side has the shape on its right, going from corner to
 * corner.
 */
export type Convex = readonly InRoom[];

/** A straight line from one place to another, a shape or a wall on one side of it. */
export type Segment = { a: InRoom; b: InRoom };

/** The whole floor of a room. */
export const WHOLE_ROOM: Convex = [
  { u: 0, v: 0 },
  { u: 1, v: 0 },
  { u: 1, v: 1 },
  { u: 0, v: 1 },
];

/** Whether any of `shape` may be in its room, or on a side of it. */
export const isInReach = (shape: Convex): boolean =>
  (['u', 'v'] as const).every(
    (axis) =>
      shape.some((corner) => corner[axis] > 0) &&
      shape.some((corner) => corner[axis] < 1),
  );

/** How far over a side still is no further than on it, in square room sides. */
const ON_SIDE = 1e-9;

export const betweenSpots = (a: InRoom, b: InRoom, share: number): InRoom => ({
  u: a.u + (b.u - a.u) * share,
  v: a.v + (b.v - a.v) * share,
});

/** How far `at` is on the right of the line from `a` to `b`, times their distance. */
const rightOf = ({ a, b }: Segment, at: InRoom): number =>
  (b.u - a.u) * (at.v - a.v) - (b.v - a.v) * (at.u - a.u);

/** The sides of a shape, in turn. */
export const convexSides = (shape: Convex): Segment[] =>
  shape.map((a, nth) => ({ a, b: shape[(nth + 1) % shape.length] ?? a }));

/** A shape's corners but those on the one after them. */
const apart = (shape: Convex): Convex =>
  shape.filter((at, nth) => {
    const next = shape[(nth + 1) % shape.length] ?? at;
    return Math.max(Math.abs(next.u - at.u), Math.abs(next.v - at.v)) > ON_SIDE;
  });

/** What of `shape` is on the right of `line`, and what on its left. */
function splitBy(
  shape: Convex,
  line: Segment,
): { right: Convex; left: Convex } {
  const [right, left]: [InRoom[], InRoom[]] = [[], []];
  for (const { a, b } of convexSides(shape)) {
    const [from, to] = [rightOf(line, a), rightOf(line, b)];
    if (from >= -ON_SIDE) right.push(a);
    if (from <= ON_SIDE) left.push(a);
    if (
      (from > ON_SIDE && to < -ON_SIDE) ||
      (from < -ON_SIDE && to > ON_SIDE)
    ) {
      const on = betweenSpots(a, b, from / (from - to));
      right.push(on);
      left.push(on);
    }
  }
  return { right: apart(right), left: apart(left) };
}

/** Twice the area of a shape. */
const doubleArea = ([first, ...rest]: Convex): number => {
  let area = 0;
  for (const [nth, a] of rest.entries()) {
    const b = rest[nth + 1];
    if (first && b) area += rightOf({ a: first, b: a }, b);
  }
  return area;
};

/** Whether there is anything in a shape, one cut along its own side leaving none. */
const isShape = (shape: Convex): boolean => doubleArea(shape) > ON_SIDE;

/** What `shape` and `other` both cover; null for nothing. */
export function shared(shape: Convex, other: Convex): Convex | null {
  let left = shape;
  for (const side of convexSides(other)) left = splitBy(left, side).right;
  return isShape(left) ? left : null;
}

/** What `shapes` cover once `hole` is cut from them, in shapes again. */
export const without = (shapes: readonly Convex[], hole: Convex): Convex[] =>
  shapes.flatMap((shape) => {
    if (shared(shape, hole) === null) return [shape];
    const kept: Convex[] = [];
    let rest = shape;
    for (const side of convexSides(hole)) {
      const { right, left } = splitBy(rest, side);
      if (isShape(left)) kept.push(left);
      rest = right;
    }
    return kept;
  });

export const holdsSpot = (shape: Convex, at: InRoom): boolean =>
  convexSides(shape).every((side) => rightOf(side, at) >= 0);

/** From what share of a line to what share of it is in a shape; null where none is. */
function within(
  { a, b }: Segment,
  shape: Convex,
): readonly [from: number, to: number] | null {
  let [from, to] = [0, 1];
  for (const side of convexSides(shape)) {
    const [start, end] = [rightOf(side, a), rightOf(side, b)];
    if (start <= ON_SIDE && end <= ON_SIDE) return null;
    if (start < 0) from = Math.max(from, start / (start - end));
    if (end < 0) to = Math.min(to, start / (start - end));
  }
  return to - from > ON_SIDE ? [from, to] : null;
}

/** What of `line` is in `shape`; null for nothing, and for a line along a side of it. */
export function lineIn(line: Segment, shape: Convex): Segment | null {
  const share = within(line, shape);
  return (
    share && {
      a: betweenSpots(line.a, line.b, share[0]),
      b: betweenSpots(line.a, line.b, share[1]),
    }
  );
}

/** What of `lines` is in none of `shapes`. */
export function linesOutside(
  lines: readonly Segment[],
  shapes: readonly Convex[],
): Segment[] {
  let left = [...lines];
  for (const shape of shapes) {
    left = left.flatMap((line) => {
      const share = within(line, shape);
      if (share === null) return [line];
      const { a, b } = line;
      return [
        ...(share[0] > ON_SIDE ? [{ a, b: betweenSpots(a, b, share[0]) }] : []),
        ...(share[1] < 1 - ON_SIDE
          ? [{ a: betweenSpots(a, b, share[1]), b }]
          : []),
      ];
    });
  }
  return left;
}
