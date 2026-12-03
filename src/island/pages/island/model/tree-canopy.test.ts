import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CubeCell } from '@/island/shared/globe';

import { finerWithin, latticeTriangles, spotsUnder } from './tree-canopy';

describe('tree canopy', () => {
  it('keeps the triangles of the lattice and drops the skirt', () => {
    // A lattice of 2×2 vertices, then a skirt triangle on vertices 4 and 5.
    const kept = latticeTriangles([0, 1, 2, 1, 3, 2, 0, 4, 5], 2);
    assert.deepEqual([...kept], [0, 1, 2, 1, 3, 2]);
  });

  it('finds the finer tiles inside a tile, at any depth', () => {
    const key: CubeCell = { face: 'py', level: 5, x: 3, y: 6 };
    const child: CubeCell = { face: 'py', level: 6, x: 7, y: 12 };
    const grandchild: CubeCell = { face: 'py', level: 7, x: 12, y: 27 };
    const found = finerWithin(key, [
      key,
      child,
      grandchild,
      { face: 'py', level: 6, x: 8, y: 12 },
      { face: 'ny', level: 6, x: 7, y: 12 },
      { face: 'py', level: 4, x: 1, y: 3 },
    ]);
    assert.deepEqual(found, [child, grandchild]);
  });

  it('lays a tile over the spots its children lay over', () => {
    const whole = spotsUnder({ face: 'px', level: 10, x: 5, y: 9 }, 33);
    const child = spotsUnder({ face: 'px', level: 11, x: 11, y: 18 }, 33);
    assert.equal(whole.step, 2 * child.step);
    // The child's south-west corner is the middle of its parent's south edge.
    assert.deepEqual(child.origin, [
      whole.origin[0] + 16 * whole.step,
      whole.origin[1],
    ]);
    // A finest placing cell is four spots a side.
    assert.equal(spotsUnder({ face: 'px', level: 18, x: 0, y: 0 }, 5).step, 1);
  });
});
