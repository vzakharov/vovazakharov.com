import { dot, Fn, uniform } from 'three/tsl';
import { type Node, Vector3 } from 'three/webgpu';

import { latticeShift } from '../lib/lattice-shift';

/** The open world's shift of every lattice the shaders hash, whole cells. */
const worldShift = uniform(new Vector3());

/** Keys every `latticeValue` to the world at path `world`. */
export function rollLattice(world: string): void {
  worldShift.value.set(...latticeShift(world));
}

/** A lattice cell as the open world numbers it: what a hash of a cell folds. */
export const worldCell = (cell: Node<'vec3'>): Node<'vec3'> =>
  cell.add(worldShift);

/**
 * A lattice point's value, 0 to 1, the open world's own: the one hash every
 * noise the shaders draw is built on.
 */
export const latticeValue = Fn(([point]: [Node<'vec3'>]) => {
  const folded = worldCell(point).mul(0.1031).fract().toVar();
  folded.addAssign(dot(folded, folded.zyx.add(31.32)));
  return folded.x.add(folded.y).mul(folded.z).fract();
});
