import type { Ranged } from '@/kernel/shared/typings';

import {
  cross,
  dot,
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';

import { outFromWall } from '../../../roam';

/** How far before a surface whoever feels for it starts, in room sides. */
const FEELS_FROM = 0.06;

/** How far on from `from` towards `way`, in lengths of that, a triangle is met; `Infinity` where it is not. */
function metAt(from: Vec3, way: Vec3, [a, b, c]: readonly Vec3[]): number {
  if (a === undefined || b === undefined || c === undefined) return Infinity;
  const [ab, ac, off] = [minus(b, a), minus(c, a), minus(from, a)];
  const normal = cross(way, ac);
  const flat = dot(ab, normal);
  if (Math.abs(flat) < 1e-12) return Infinity;
  const over = cross(off, ab);
  const [u, v] = [dot(off, normal) / flat, dot(way, over) / flat];
  const far = dot(ac, over) / flat;
  return u >= 0 && v >= 0 && u + v <= 1 && far >= 0 ? far : Infinity;
}

const leastToMost = (all: readonly number[]): Ranged => ({
  from: Math.min(...all),
  to: Math.max(...all),
});

const areMeeting = (one: Ranged, other: Ranged): boolean =>
  one.from < other.to && other.from < one.to;

/** A surface as it is felt by whoever stands before it, all of it so far `right`, as one looks out from there, and so far `up`. */
export type Felt = {
  /** How far behind the front of it the first thing there is: less than 0 before it, and `Infinity` for nothing. */
  depthAt: (right: number, up: number) => number;
  /** The same of the foremost thing that is anywhere between the two and the two. */
  foremostIn: (right: Ranged, up: Ranged) => number;
};

/** What of `quads` there is to feel within `reach` room sides to either side of the front of `mounted`. */
export function felt(
  quads: readonly Quad[],
  mounted: WallMounted,
  reach: number,
): Felt {
  const {
    at,
    facing: { u: east, v: south },
  } = mounted;
  const near: Vec3[][] = [];
  const spans: Array<Record<'right' | 'up' | 'deep', Ranged>> = [];
  for (const { corners } of quads) {
    const sides = corners.map(
      ([x, , z]) => (z - at.v) * east - (x - at.u) * south,
    );
    const right = leastToMost(sides);
    if (right.from >= reach || right.to <= -reach) continue;
    const [a, b, c, d] = corners;
    near.push([a, b, c], [a, c, d]);
    const depths = corners.map(
      ([x, , z]) => (at.u - x) * east + (at.v - z) * south,
    );
    const up = leastToMost(corners.map((corner) => corner[1]));
    const deep = leastToMost(depths);
    if (deep.to > -FEELS_FROM) spans.push({ right, up, deep });
  }
  const into: Vec3 = [-east, 0, -south];
  return {
    depthAt: (right, up) => {
      const { u, v } = outFromWall(mounted, 0, right);
      const from = plus([u, up, v], times(into, -FEELS_FROM));
      const fars = near.map((triangle) => metAt(from, into, triangle));
      return Math.min(...fars) - FEELS_FROM;
    },
    foremostIn: (right, up) =>
      Math.min(
        Infinity,
        ...spans
          .filter(
            (span) => areMeeting(span.right, right) && areMeeting(span.up, up),
          )
          .map(({ deep }) => Math.max(deep.from, -FEELS_FROM)),
      ),
  };
}
