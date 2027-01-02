import type { Surface } from '@/cube/shared/lib/surface';
import {
  cross,
  dot,
  forward,
  minus,
  plus,
  type Quad,
  type Stuff,
  times,
  unit,
  UP,
  type Vec3,
} from '@/cube/entities/world';

/**
 * What a face of a carriage does besides being there: `leading` and `trailing`
 * are leaves of a door, sliding ahead and back as it opens; `driver` is who
 * drives, in the cab that leads alone; the last three shine, a `beam` ahead of
 * the train and red behind it, and a `sign` shows what it is lettered with.
 */
export const COACH_PARTS = [
  'fixed',
  'leading',
  'trailing',
  'driver',
  'pane',
  'lamp',
  'beam',
  'sign',
] as const;
export type CoachPart = (typeof COACH_PARTS)[number];

/** What a face is made of, and whether the carriage's own lamps light it or what is outside. */
export type Coat = Required<Stuff> & { part: CoachPart; isInner: boolean };

const coat =
  (isInner: boolean) =>
  (surface: Surface, paint: number, part: CoachPart = 'fixed'): Coat => ({
    surface,
    paint,
    part,
    isInner,
  });

/** A coat of what is outside a carriage, and of what is in it. */
export const outer = coat(false);
export const inner = coat(true);

/** A window's glass. */
export const PANE = outer('glass', 0x10_16_15, 'pane');

type Four<T> = readonly [T, T, T, T];

/**
 * A face of a carriage, in metres of its own frame: ahead from its middle, up
 * from a platform's top, and to the right. The points `around` it go counter-clockwise
 * seen from outside, each with the normal it is lit by; on a sign each has its
 * place on what is lettered, across and down it from 0 to 1.
 */
export type Plate = {
  around: Four<Vec3>;
  normals: Four<Vec3>;
  coat: Coat;
  printed?: Quad['printed'];
};

/** The face with these `corners`, whichever way round, facing where its `normals` do. */
export function plate(
  coatOf: Coat,
  corners: Four<Vec3>,
  normals: Four<Vec3>,
): Plate {
  const [a, b, c, d] = corners;
  // Its diagonals: a side may be of no length where the face is a triangle.
  const faces = cross(minus(c, a), minus(d, b));
  const [na, nb, nc, nd] = normals;
  const isRight = dot(faces, plus(plus(na, nb), plus(nc, nd))) >= 0;
  return isRight
    ? { around: corners, normals, coat: coatOf }
    : { around: [a, d, c, b], normals: [na, nd, nc, nb], coat: coatOf };
}

/** A flat `plate`. */
export const flatPlate = (
  coatOf: Coat,
  corners: Four<Vec3>,
  normal: Vec3,
): Plate => plate(coatOf, corners, [normal, normal, normal, normal]);

/** The box between two corners. */
export function crate(coatOf: Coat, from: Vec3, to: Vec3): Plate[] {
  const ends = (axis: 0 | 1 | 2): readonly [number, number] => [
    Math.min(from[axis], to[axis]),
    Math.max(from[axis], to[axis]),
  ];
  const [[back, front], [low, high], [left, right]] = [
    ends(0),
    ends(1),
    ends(2),
  ];
  const across = (x: number, way: -1 | 1): Plate =>
    flatPlate(
      coatOf,
      [
        [x, low, left],
        [x, high, left],
        [x, high, right],
        [x, low, right],
      ],
      [way, 0, 0],
    );
  const lying = (y: number, way: -1 | 1): Plate =>
    flatPlate(
      coatOf,
      [
        [back, y, left],
        [front, y, left],
        [front, y, right],
        [back, y, right],
      ],
      [0, way, 0],
    );
  const crateBeside = (z: number, way: -1 | 1): Plate =>
    flatPlate(
      coatOf,
      [
        [back, low, z],
        [front, low, z],
        [front, high, z],
        [back, high, z],
      ],
      [0, 0, way],
    );
  return [
    across(back, -1),
    across(front, 1),
    lying(low, -1),
    lying(high, 1),
    crateBeside(left, -1),
    crateBeside(right, 1),
  ];
}

/** Two ways of length 1, square to `axis` and to each other. */
function aboutAxis(axis: Vec3): readonly [Vec3, Vec3] {
  const hint: Vec3 = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : UP;
  const first = unit(cross(hint, axis));
  return [first, cross(axis, first)];
}

/** The ways out from `axis` all round it, in `sides` steps, the first again at the end. */
function spokes(axis: Vec3, sides: number): Vec3[] {
  const [first, second] = aboutAxis(axis);
  return Array.from({ length: sides + 1 }, (_, nth) => {
    const [cos, , sin] = forward((2 * Math.PI * (nth % sides)) / sides);
    return plus(times(first, cos), times(second, sin));
  });
}

/** Each of `list` with the one after it. */
export const inPairs = <T>(list: readonly T[]): Array<readonly [T, T]> =>
  list.slice(1).map((next, nth) => [list[nth] ?? next, next] as const);

/** A tube's side from one end to the other, `radii` its radius at each; `isHollow` shows it from within. */
export function tube(
  coatOf: Coat,
  [from, to]: readonly [Vec3, Vec3],
  radii: number | readonly [number, number],
  sides = 8,
  isHollow = false,
): Plate[] {
  const [near, far] = typeof radii === 'number' ? [radii, radii] : radii;
  return inPairs(spokes(unit(minus(to, from)), sides)).map(([a, b]) => {
    const [na, nb] = isHollow ? [times(a, -1), times(b, -1)] : [a, b];
    return plate(
      coatOf,
      [
        plus(from, times(a, near)),
        plus(to, times(a, far)),
        plus(to, times(b, far)),
        plus(from, times(b, near)),
      ],
      [na, na, nb, nb],
    );
  });
}

/** A ring facing `way` from `hole` to `radius` out of its middle; with no `hole` a disc. */
export const discPlates = (
  coatOf: Coat,
  at: Vec3,
  way: Vec3,
  radius: number,
  hole = 0,
  sides = 16,
): Plate[] =>
  inPairs(spokes(way, sides)).map(([a, b]) =>
    flatPlate(
      coatOf,
      [
        plus(at, times(a, hole)),
        plus(at, times(a, radius)),
        plus(at, times(b, radius)),
        plus(at, times(b, hole)),
      ],
      way,
    ),
  );

/** A point of a ball about `at`, the way `way` from its middle. */
const onBall = (at: Vec3, way: Vec3, radius: number): Vec3 =>
  plus(at, times(way, radius));

/** A ball. */
export function ball(coatOf: Coat, at: Vec3, radius: number): Plate[] {
  const around = spokes(UP, 12);
  const rows = Array.from({ length: 7 }, (_, nth) => {
    const [cos, , sin] = forward(Math.PI * (nth / 6 - 0.5));
    return around.map((out) => plus(times(out, cos), times(UP, sin)));
  });
  return inPairs(rows).flatMap(([low, high]) =>
    inPairs(low).flatMap(([a, b], nth) => {
      const [d, c] = [high[nth], high[nth + 1]];
      if (c === undefined || d === undefined) return [];
      const corners = [
        onBall(at, a, radius),
        onBall(at, b, radius),
        onBall(at, c, radius),
        onBall(at, d, radius),
      ] as const;
      return [plate(coatOf, corners, [a, b, c, d])];
    }),
  );
}
