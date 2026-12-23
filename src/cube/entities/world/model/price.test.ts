import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appreciated, fareOf } from './price';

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

  it('leaves a match at the one cuble it is, and never pays for one taken', () => {
    assert.deepEqual(
      [66, 10, 9, 8, 7, 6].map((n) => appreciated(1, n)),
      [1, 1, 5, 39, 309, 2399],
    );
  });

  it('ends every price in a nine from ten cubles up', () => {
    for (const base of [1, 50, 100]) {
      for (let n = 1; n <= 66; n += 1) {
        const price = appreciated(base, n);
        assert.ok(price < 10 || price % 10 === 9, String(price));
      }
    }
  });

  it('has a trip to a room cost about a tenth of the room', () => {
    assert.deepEqual(
      [66, 10, 9].map((n) => fareOf(n)),
      [9, 9, 49],
    );
    for (let n = 2; n <= 66; n += 1) {
      const share = fareOf(n) / appreciated(100, n);
      assert.ok(share > 0.08 && share < 0.12, `${share} on floor ${n}`);
    }
  });

  it('stays a safe whole number on the dearest floor', () => {
    assert.ok(Number.isSafeInteger(appreciated(100, 1)));
  });
});
