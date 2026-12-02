import {
  cross,
  FACES,
  faceToSphere,
  length,
  R,
  scaled,
  sphereToFace,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';

/**
 * The grid a world's drainage is computed on: every cube face cut into
 * `2^level × 2^level` cells, cell `(x, y)` of face `f` (in `FACES` order) at
 * `f · 4^level + y · 2^level + x`, `x` along the face's `u` and `y` along its
 * `v`. The cube-sphere tiles of the same level are these cells.
 */
export const cellCount = (level: number): number => 6 * 4 ** level;

type Placed = {
  readonly face: (typeof FACES)[number];
  readonly x: number;
  readonly y: number;
  readonly side: number;
};

function placed(level: number, cell: number): Placed {
  const side = 2 ** level;
  const within = cell % (side * side);
  const face = FACES[Math.floor(cell / (side * side))];
  if (!face) throw new RangeError(`no cell ${cell} at level ${level}`);
  return { face, side, x: within % side, y: Math.floor(within / side) };
}

const coordinate = (index: number, side: number) =>
  (2 * (index + 0.5)) / side - 1;

/** The direction of `cell`'s centre. */
export function cellCentre(level: number, cell: number): Vec3 {
  const { face, x, y, side } = placed(level, cell);
  return faceToSphere(face, coordinate(x, side), coordinate(y, side));
}

/** The cell holding direction `p` (any length but zero). */
export function cellAt(level: number, p: Vec3): number {
  const side = 2 ** level;
  const { face, u, v } = sphereToFace(p);
  const index = (r: number) =>
    Math.min(side - 1, Math.max(0, Math.floor(((r + 1) / 2) * side)));
  return FACES.indexOf(face) * side * side + index(v) * side + index(u);
}

/**
 * The steps from `cell`'s centre to the next cell's along `u` and along `v`,
 * as chords of the unit sphere; at a face's last row or column, the step from
 * the cell before, which differs from it in the second order.
 */
function steps(level: number, cell: number): readonly [Vec3, Vec3, Vec3] {
  const { face, x, y, side } = placed(level, cell);
  const u = coordinate(x, side);
  const v = coordinate(y, side);
  const centre = faceToSphere(face, u, v);
  const h = 2 / side;
  const along = (du: number, dv: number): Vec3 =>
    u + du > 1 || v + dv > 1
      ? sub(centre, faceToSphere(face, u - du, v - dv))
      : sub(faceToSphere(face, u + du, v + dv), centre);
  return [centre, along(h, 0), along(0, h)];
}

/** The direction `du` and `dv` of a cell's step off `cell`'s centre along `u` and `v`. */
export function cellPoint(
  level: number,
  cell: number,
  du: number,
  dv: number,
): Vec3 {
  const [centre, eu, ev] = steps(level, cell);
  return unit(sum(centre, sum(scaled(eu, du), scaled(ev, dv))));
}

/** `cell`'s area on the ground, square metres. */
export function cellArea(level: number, cell: number): number {
  const [, eu, ev] = steps(level, cell);
  return R * R * length(cross(eu, ev));
}

const RING = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const;

/**
 * Writes the cells around `cell` into `out` (eight slots) and returns how many:
 * the eight around it on its face, and across a face edge the cells holding
 * the points one step out, so a cube corner's cell has seven. Not symmetric to
 * the cell across an edge: a neighbour's ring may leave this cell out.
 */
export function neighbours(
  level: number,
  cell: number,
  out: Int32Array,
): number {
  const { x, y, side } = placed(level, cell);
  if (x > 0 && y > 0 && x < side - 1 && y < side - 1) {
    for (const [k, [dx, dy]] of RING.entries()) out[k] = cell + dy * side + dx;
    return RING.length;
  }
  const [centre, eu, ev] = steps(level, cell);
  let count = 0;
  for (const [dx, dy] of RING) {
    const next = cellAt(
      level,
      sum(centre, sum(scaled(eu, dx), scaled(ev, dy))),
    );
    if (next === cell || out.subarray(0, count).includes(next)) continue;
    out[count] = next;
    count += 1;
  }
  return count;
}
