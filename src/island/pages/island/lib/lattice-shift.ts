import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Vec3 } from '@/island/shared/globe';

/**
 * How many whole cells a world shifts the lattice by along each axis, at
 * most: few, so a shifted coordinate folds with the precision an unshifted
 * one does.
 */
const SHIFT_CELLS = 97;

const SHIFT = roll.struct({
  x: roll.pick(SHIFT_CELLS),
  y: roll.pick(SHIFT_CELLS),
  z: roll.pick(SHIFT_CELLS),
});

/**
 * The whole cells the world at path `world` shifts every lattice its shaders
 * hash by, so no two worlds draw the same grain, cloud or storm at the same
 * place.
 */
export function latticeShift(world: string): Vec3 {
  const wordAt = pathHash(world);
  const { x, y, z } = rollWith(SHIFT, (path) => wordAt(`lattice/${path}`));
  return [x, y, z];
}
