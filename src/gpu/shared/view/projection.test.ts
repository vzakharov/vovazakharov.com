import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { multiply } from './matrix';
import { lookAlong, perspective } from './projection';
import type { Vec3 } from './vec3';

/** `point` through `matrix`, divided by w. */
function project(matrix: Float32Array, [x, y, z]: Vec3): Vec3 {
  const at = (row: number) =>
    (matrix[row] ?? 0) * x +
    (matrix[4 + row] ?? 0) * y +
    (matrix[8 + row] ?? 0) * z +
    (matrix[12 + row] ?? 0);
  const w = at(3);
  return [at(0) / w, at(1) / w, at(2) / w];
}

describe('perspective', () => {
  const matrix = multiply(
    perspective(1.2, 1, 2, 4e7),
    lookAlong([0, 0, 0], [0, 0, -1]),
  );
  const depth = (ahead: number) => project(matrix, [0, 0, -ahead])[2];

  it('reverses depth: the near plane at 1, the far at 0, nearer greater', () => {
    assert.ok(Math.abs(depth(2) - 1) < 1e-6);
    assert.ok(Math.abs(depth(4e7)) < 1e-6);
    assert.ok(depth(10) > depth(11));
  });

  it('puts what is ahead in the middle', () => {
    const [x, y] = project(matrix, [0, 0, -100]);
    assert.ok(Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6);
  });
});
