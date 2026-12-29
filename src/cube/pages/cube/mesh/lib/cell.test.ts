import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cellOf, columnAndRow } from './cell';

describe('cellOf', () => {
  it('keeps the low six bits of the column, and of the row a byte up', () => {
    assert.equal(cellOf({ x: 5n, y: 3n }), 5 | (3 << 8));
    assert.equal(cellOf({ x: (1n << 40n) + 65n, y: 64n }), 1);
    assert.deepEqual(columnAndRow({ x: 5n, y: 67n }), [5, 3]);
  });
});
