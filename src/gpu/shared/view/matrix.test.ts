import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { inverse, multiply } from './matrix';
import { lookAlong, perspective } from './projection';

describe('inverse', () => {
  it('undoes a camera’s view-projection', () => {
    const matrix = multiply(
      perspective(1.2, 16 / 9, 0.004, 24),
      lookAlong([0.4, 0.3, 0.6], [0.75, -0.2, 0.63]),
    );
    const identity = multiply(matrix, inverse(matrix));
    for (const [index, value] of identity.entries()) {
      const expected = index % 5 === 0 ? 1 : 0;
      assert.ok(
        Math.abs(value - expected) < 1e-3,
        `entry ${String(index)} is ${String(value)}`,
      );
    }
  });

  it('refuses a singular matrix', () => {
    assert.throws(() => inverse(new Float32Array(16)), /singular/);
  });
});
