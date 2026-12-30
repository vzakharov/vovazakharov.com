import type { WithInk } from '@/kernel/shared/typings';

import {
  cross,
  dot,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { panel } from '@/cube/features/happenings';

/** A face by the numbers of its corners, a triangle's last two the same. */
type Face = readonly [number, number, number, number];
/** A closed surface, and each of its points a pen's line farther `out` of it. */
export type Skin = {
  points: readonly Vec3[];
  out: readonly Vec3[];
  faces: readonly Face[];
};

/** What a skin is painted, and the pen its outline is drawn with. */
export type Pens = WithInk & { fill: number };

/** Where a point of the drawing stands in the room. */
export type Placing = (point: Vec3) => Vec3;

const ORIGIN: Vec3 = [0, 0, 0];

/** A pixel of the drawing, in room sides, once it is off the paper. */
export const PER_PIXEL = 1 / 6000;

/** How wide a line of the drawing is, in its own pixels. */
const PEN_WIDE = 13;

/** `list[index]`, which has to be there. */
export function nth<Item>(list: readonly Item[], index: number): Item {
  const item = list[index];
  if (item === undefined) throw new RangeError(`Nothing at ${String(index)}`);
  return item;
}

/** Square to each face, twice its area long. */
const squareTo = (points: readonly Vec3[], faces: readonly Face[]): Vec3[] =>
  faces.map(([a, b, c, d]) =>
    cross(
      minus(nth(points, c), nth(points, a)),
      minus(nth(points, d), nth(points, b)),
    ),
  );

/** `face` seen from its other side. */
const reversed = ([a, b, c, d]: Face): Face =>
  c === d ? [a, c, b, b] : [a, d, c, b];

/** The closed surface of `faces` between `points`, which look out of it whichever way they were told. */
function outward(points: readonly Vec3[], told: readonly Face[]): Skin {
  const squares = squareTo(points, told);
  const volume = told.reduce(
    (sum, [a], face) =>
      sum + dot(minus(nth(points, a), nth(points, 0)), nth(squares, face)),
    0,
  );
  const faces = volume < 0 ? told.map((face) => reversed(face)) : told;
  const sums: Vec3[] = points.map(() => ORIGIN);
  for (const [face, [a, b, c, d]] of told.entries()) {
    const square = nth(squares, face);
    for (const corner of c === d ? [a, b, c] : [a, b, c, d])
      sums[corner] = plus(nth(sums, corner), square);
  }
  const wide = volume < 0 ? -PEN_WIDE : PEN_WIDE;
  const out = points.map((point, corner) =>
    plus(point, times(unitOf(nth(sums, corner)), wide)),
  );
  return { points, out, faces };
}

const summed = (points: readonly Vec3[]): Vec3 => {
  let sum = ORIGIN;
  for (const point of points) sum = plus(sum, point);
  return sum;
};

/** The skin through `rings`, each of as many points as the next, closed at both ends. */
export function skinOf(rings: ReadonlyArray<readonly Vec3[]>): Skin {
  const sides = nth(rings, 0).length;
  const last = rings.length - 1;
  const middleOf = (ring: readonly Vec3[]): Vec3 =>
    times(summed(ring), 1 / sides);
  const points = [
    ...rings.flat(),
    middleOf(nth(rings, 0)),
    middleOf(nth(rings, last)),
  ];
  const [near, far] = [points.length - 2, points.length - 1];
  const around = Array.from(
    { length: sides },
    (_, side) => [side, (side + 1) % sides] as const,
  );
  return outward(points, [
    ...around.map(([a, b]) => [near, b, a, a] as const),
    ...rings
      .slice(1)
      .flatMap((_, ring) =>
        around.map(
          ([a, b]) =>
            [
              ring * sides + a,
              ring * sides + b,
              (ring + 1) * sides + b,
              (ring + 1) * sides + a,
            ] as const,
        ),
      ),
    ...around.map(
      ([a, b]) =>
        [far, last * sides + a, last * sides + b, last * sides + b] as const,
    ),
  ]);
}

const lengthOf = ([x, y, z]: Vec3): number => Math.hypot(x, y, z);

/** `v` at length 1, or as it is where it has none. */
export function unitOf(v: Vec3): Vec3 {
  const long = lengthOf(v);
  return long < 1e-9 ? v : times(v, 1 / long);
}

/** `v` slid along `way` onto the plane square to `square`, no farther than `most`. */
function slid(v: Vec3, way: Vec3, square: Vec3, most: number): Vec3 {
  const along = dot(way, square);
  const by = Math.abs(along) < 1e-6 ? 0 : -dot(v, square) / along;
  return plus(v, times(way, Math.max(-most, Math.min(most, by))));
}

/** A point a pipe goes through, and how thick it is there, as a half. */
export type Joint = readonly [at: Vec3, half: number];

/**
 * The rings of a pipe through `joints`, mitred where it turns: `section` is its
 * outline at the first of them, at a half-thickness of 1, about the origin and
 * square to where the pipe sets out.
 */
export function pipeRings(
  joints: readonly Joint[],
  section: readonly Vec3[],
): Vec3[][] {
  const ways = joints
    .slice(1)
    .map(([to], leg) => unitOf(minus(to, nth(joints, leg)[0])));
  let carried = section;
  return joints.map(([at, half], joint) => {
    const before = nth(ways, Math.max(0, joint - 1));
    const after = nth(ways, Math.min(ways.length - 1, joint));
    const mitred = carried.map((v) =>
      slid(v, before, plus(before, after), 1.4),
    );
    carried = mitred.map((v) => slid(v, after, after, 3));
    return mitred.map((v) => plus(at, times(v, half)));
  });
}

/** A round outline of `sides` corners square to `way`. */
export function roundAbout(way: Vec3, sides: number): Vec3[] {
  const hint: Vec3 = Math.abs(way[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
  const p = unitOf(cross(way, hint));
  const q = cross(unitOf(way), p);
  return Array.from({ length: sides }, (_, side) => {
    const angle = ((side + 0.5) / sides) * 2 * Math.PI;
    return plus(times(p, Math.cos(angle)), times(q, Math.sin(angle)));
  });
}

/**
 * `skin` as a pen has it from wherever it is looked at: painted, and about it a
 * wider one inside out, of which only the rim past the outline is ever seen.
 */
export function inked(
  room: Room,
  skin: Skin,
  { fill, ink }: Pens,
  place: Placing,
): Quad[] {
  const { points, out, faces } = skin;
  const placed = points.map((point) => place(point));
  const rim = out.map((point) => place(point));
  return faces.flatMap((face) => [
    ...facing(room, face, placed, fill),
    ...facing(room, reversed(face), rim, ink),
  ]);
}

/** The face of the corners numbered `of` among `points`; none where it has shrunk to nothing. */
function facing(
  room: Room,
  corners: Face,
  points: readonly Vec3[],
  tint: number,
): Quad[] {
  const [p, q, r, s] = corners.map((corner) => nth(points, corner));
  if (p === undefined || q === undefined || r === undefined || s === undefined)
    return [];
  if (lengthOf(cross(minus(q, p), minus(r, p))) < 1e-13) return [];
  return [panel(room, [p, q, r, s], { stuff: 'paper', tint })];
}

/** A pen's line along `points` of a front looking along x, each a little longer than its stretch so that they join. */
export function penned(
  room: Room,
  points: readonly Vec3[],
  ink: number,
  place: Placing,
): Quad[] {
  const half = PEN_WIDE / 2;
  const quads = points.slice(1).flatMap((to, leg) => {
    const from = nth(points, leg);
    const way = unitOf(minus(to, from));
    const side = times(unitOf(cross([1, 0, 0], way)), half);
    const [a, b] = [
      minus(from, times(way, half * 0.7)),
      plus(to, times(way, half * 0.7)),
    ];
    const corners = [
      minus(a, side),
      minus(b, side),
      plus(b, side),
      plus(a, side),
    ].map((point) => place(point));
    return facing(room, [0, 1, 2, 3], corners, ink);
  });
  return quads;
}
