import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appreciated } from './price';
import { priceOf } from './sale';

describe('appreciated', () => {
  it('charges the base from floor 10 down, whatever the base', () => {
    for (const base of [10, 50, 100]) {
      for (const n of [10, 11, 43, 66])
        assert.equal(appreciated(base, n), base);
      assert.ok(appreciated(base, 9) > base);
    }
  });

  it('charges eight times more for each floor up', () => {
    assert.deepEqual(
      [9, 8, 7, 6].map((n) => appreciated(50, n)),
      [238, 1907, 15_259, 122_070],
    );
  });

  it('keeps a matchbox a tenth of a room, to the whole cuble', () => {
    for (let n = 1; n <= 12; n += 1) {
      assert.ok(Math.abs(appreciated(10, n) - priceOf(n) / 10) <= 0.5);
    }
  });

  it('stays a safe whole number on the dearest floor', () => {
    assert.ok(Number.isSafeInteger(appreciated(100, 1)));
  });
});
