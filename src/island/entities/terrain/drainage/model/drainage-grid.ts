import {
  cross,
  type CubeCell,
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

function placed(level: number, cell: number): CubeCell {
  const side = 2 ** level;
  const within = cell % (side * side);
  const face = FACES[Math.floor(cell / (side * side))];
  if (!face) throw new RangeError(`no cell ${cell} at level ${level}`);
  return { face, level, x: within % side, y: Math.floor(within / side) };
}

const coordinate = (index: number, side: number) =>
  (2 * (index + 0.5)) / side - 1;

/** The direction of `cell`'s centre. */
export function cellCentre(level: number, cell: number): Vec3 {
  const { face, x, y } = placed(level, cell);
  const side = 2 ** level;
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
  const { face, x, y } = placed(level, cell);
  const side = 2 ** level;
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

/** A cell's edge at `level`, metres, about: a quarter of the equator over the cells along a face. */
export const cellEdge = (level: number): number =>
  (Math.PI * R) / 2 / 2 ** level;

/** How many levels up the blocks stand that `cellGrounds` rules out whole. */
const BLOCK_LEVELS = 4;
/** Where the open sea's ground is left unread, it stands here, metres. */
const OPEN_SEA = -1;

/**
 * The ground at every cell's centre, metres, read through `heightAt` only
 * where land may be: `inland` is the distance to the coast, metres, negative
 * offshore, drawn without bends shorter than `finest`, and a block of cells
 * whose centre lies further out to sea than the block reaches is all
 * `OPEN_SEA`, as is a cell further out than its own edge. A world that is
 * mostly sea costs what its land does.
 */
export function cellGrounds(
  level: number,
  heightAt: (p: Vec3) => number,
  inland: (p: Vec3, finest: number) => number,
): Float32Array {
  const ground = new Float32Array(cellCount(level)).fill(OPEN_SEA);
  const blockLevel = Math.max(0, level - BLOCK_LEVELS);
  const span = 2 ** (level - blockLevel);
  const side = 2 ** level;
  const edge = cellEdge(level);
  const blockEdge = cellEdge(blockLevel);
  for (let block = 0; block < cellCount(blockLevel); block += 1) {
    if (inland(cellCentre(blockLevel, block), blockEdge) < -2 * blockEdge)
      continue;
    const { face, x, y } = placed(blockLevel, block);
    const first = FACES.indexOf(face) * side * side;
    for (let cy = y * span; cy < (y + 1) * span; cy += 1) {
      for (let cx = x * span; cx < (x + 1) * span; cx += 1) {
        const cell = first + cy * side + cx;
        const centre = cellCentre(level, cell);
        if (inland(centre, edge) >= -edge) ground[cell] = heightAt(centre);
      }
    }
  }
  return ground;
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
  const side = 2 ** level;
  const x = cell % side;
  const y = Math.floor(cell / side) % side;
  if (x > 0 && y > 0 && x < side - 1 && y < side - 1) {
    out[0] = cell - side - 1;
    out[1] = cell - side;
    out[2] = cell - side + 1;
    out[3] = cell - 1;
    out[4] = cell + 1;
    out[5] = cell + side - 1;
    out[6] = cell + side;
    out[7] = cell + side + 1;
    return 8;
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
