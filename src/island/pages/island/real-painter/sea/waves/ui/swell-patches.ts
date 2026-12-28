import { f32, wgsl } from '@/gpu/shared/shader';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

/**
 * The swell's tile laid in patches: a lattice of equilateral triangles over
 * each laying's plan, every corner reading the tile at an offset of its own
 * and a point blending its triangle's three corners. The tile repeats every
 * few kilometres, and from the air the swell would show as the same patch in
 * rows; read in patches, no two neighbouring stretches of sea are the same
 * stretch of tile.
 */

/** Metres along a triangle's side: half a tile, so no patch holds a repeat. */
const PATCH_SIDE = 1600;

/**
 * Patches along each of the lattice's two axes before it repeats: the
 * corners' offsets are drawn from a corner's index taken modulo this, so the
 * anchors the block carries stay in the range a float32 holds to the metre.
 */
export const PATCH_REPEAT = 256;

/**
 * `[x, y]` in the lattice's skewed frame, in patches: whole numbers there are
 * the triangles' corners.
 */
export const skewed = (x: number, y: number): readonly [number, number] => [
  (x - y / Math.sqrt(3)) / PATCH_SIDE,
  (2 * y) / Math.sqrt(3) / PATCH_SIDE,
];

const hash = pathHash('0');

/** What the corners' offsets are salted with. */
const SALT = rollWith(roll.uniform(0, 2 ** 31), (path) =>
  hash(`island/real/sea/swell-patches/${path}`),
);

/** The patches' numbers as `planet-waves.wgsl` holds them. */
export const SWELL_PATCHES = wgsl(
  'island/pages/island/real-painter/sea/waves/ui/swell-patches',
  /* wgsl */ `
/// Plan metres into the lattice's skewed frame: \`PATCH_SKEW * plan\`.
const PATCH_SKEW = mat2x2f(${[...skewed(1, 0), ...skewed(0, 1)].map((value) => f32(value)).join(', ')});
const PATCH_REPEAT = ${String(PATCH_REPEAT)}i;
const PATCH_SALT = ${String(Math.floor(SALT))}u;
`,
);
