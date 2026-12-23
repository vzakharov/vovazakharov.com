import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appreciated } from './price';

describe('appreciated', () => {
  it('charges a cuble short of the base from floor 10 down, whatever the base', () => {
    for (const base of [10, 50, 100]) {
      for (const n of [10, 11, 43, 66])
        assert.equal(appreciated(base, n), base - 1);
      assert.ok(appreciated(base, 9) > base);
    }
  });

  it('charges about eight times more for each floor up, to two figures less a cuble', () => {
    assert.deepEqual(
      [9, 8, 7, 6, 5].map((n) => appreciated(50, n)),
      [239, 1899, 14_999, 119_999, 979_999],
    );
  });

  it('ends every price in a nine', () => {
    for (const base of [10, 50, 100]) {
      for (let n = 1; n <= 66; n += 1)
        assert.equal(appreciated(base, n) % 10, 9);
    }
  });

  it('stays a safe whole number on the dearest floor', () => {
    assert.ok(Number.isSafeInteger(appreciated(100, 1)));
  });
});
