import type { CubeCell } from '@/island/shared/globe';

import { FINEST_LEVEL } from '../../../../forest';

/** Cube levels a tree's spot lies under the finest placing cell: a cell holds four spots a side. */
const SPOT_BELOW = 2;

/**
 * The triangles of a tile mesh's `indices` that lie in its lattice of `grid`
 * vertices a side, the skirt's left out: a canopy is drawn over the ground,
 * and the skirt hangs under it.
 */
export function latticeTriangles(
  indices: ArrayLike<number>,
  grid: number,
): Uint32Array {
  const lattice = grid * grid;
  const kept: number[] = [];
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const a = indices[t] ?? 0;
    const b = indices[t + 1] ?? 0;
    const c = indices[t + 2] ?? 0;
    if (a < lattice && b < lattice && c < lattice) kept.push(a, b, c);
  }
  return Uint32Array.from(kept);
}

/** The tiles of `among` lying inside `key`, finer than it. */
export function finerWithin(
  key: CubeCell,
  among: readonly CubeCell[],
): CubeCell[] {
  return among.filter(({ face, level, x, y }) => {
    const deeper = level - key.level;
    return (
      face === key.face &&
      deeper > 0 &&
      x >> deeper === key.x &&
      y >> deeper === key.y
    );
  });
}

/**
 * Where a tile of `grid` lattice vertices a side lies among the trees' spots
 * (`treesIn`): the spot at its south-west corner, east then north, and the
 * spots one lattice cell spans.
 */
export function spotsUnder(
  { level, x, y }: CubeCell,
  grid: number,
): { readonly origin: readonly [number, number]; readonly step: number } {
  const across = 2 ** (FINEST_LEVEL + SPOT_BELOW - level);
  return { origin: [x * across, y * across], step: across / (grid - 1) };
}
