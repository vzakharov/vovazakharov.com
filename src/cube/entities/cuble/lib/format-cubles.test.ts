import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatCubles } from './format-cubles';

describe('formatCubles', () => {
  it('groups a count in thousands', () => {
    assert.equal(formatCubles(10_000_000), '10,000,000');
    assert.equal(formatCubles(2440), '2,440');
    assert.equal(formatCubles(38), '38');
    assert.equal(formatCubles(0), '0');
  });

  it('refuses what is no count of whole cubles', () => {
    for (const bad of [0.5, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => formatCubles(bad), RangeError);
    }
  });
});
