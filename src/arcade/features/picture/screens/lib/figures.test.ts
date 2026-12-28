import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { placed } from './figures';

describe('a place in a race', () => {
  it('is told as it is said', () => {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((nth) => placed(nth)),
      ['1ST', '2ND', '3RD', '4TH', '5TH'],
    );
  });
});
