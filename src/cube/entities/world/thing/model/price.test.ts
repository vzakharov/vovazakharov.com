import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { entrySchema, type Tax } from '@/cube/shared/backend-protocol';

import { appreciated, isCheapest, priceOf, taxOf } from './price';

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

  it('has a drawing pinned on the deep floors cost 499', () => {
    assert.equal(priceOf('drawing', 20), 499);
  });

  it('ends every price in a nine from ten cubles up', () => {
    for (const base of [1, 50, 100]) {
      for (let n = 1; n <= 66; n += 1) {
        const price = appreciated(base, n);
        assert.ok(price < 10 || price % 10 === 9, String(price));
      }
    }
  });

  it('stays a safe whole number on the dearest floor', () => {
    assert.ok(Number.isSafeInteger(appreciated(100, 1)));
  });
});

/** What floor `n`'s room costs a cubic metre, its side 5 m halved a floor. */
const perCube = (n: number): number =>
  priceOf('room', n) / (5 / 2 ** (n - 1)) ** 3;

describe('priceOf', () => {
  it('prices floor 2 a cuble short of a billion and every floor at about the same rate per m³', () => {
    assert.deepEqual(
      [2, 3, 4, 5, 6, 7, 8, 9].map((n) => priceOf('room', n)),
      [
        999_999_999, 129_999_999, 15_999_999, 1_999_999, 239_999, 30_999, 3799,
        479,
      ],
    );
    for (const n of [5, 8]) {
      assert.ok(Math.abs(perCube(n) / perCube(2) - 1) < 0.05);
    }
  });

  it('sells floor 10 and every floor below at 99 cubles', () => {
    for (const n of [10, 11, 30]) assert.equal(priceOf('room', n), 99);
  });

  for (const { shape } of entrySchema.options) {
    if (!('receipt' in shape)) continue;
    const of = shape.about.value;
    it(`has a ${of} cost more on each floor up from the tenth, and the same below`, () => {
      const base = priceOf(of, 10);
      for (let n = 1; n < 10; n += 1)
        assert.ok(priceOf(of, n) > priceOf(of, n + 1));
      for (const n of [11, 43, 66]) assert.equal(priceOf(of, n), base);
      assert.ok(base > 0 && Number.isSafeInteger(priceOf(of, 1)));
    });
  }
});

describe('isCheapest', () => {
  it('is of the floors where the curve has levelled out', () => {
    for (let n = 1; n <= 66; n += 1)
      assert.equal(isCheapest(n), priceOf('room', n) === priceOf('room', 66));
  });
});

const taxes = (on: Tax): number[] =>
  [0, 1, 2, 3, 4, 5, 60].map((lately) => taxOf({ on, lately }));

describe('taxOf', () => {
  it('climbs for teleporting again and again, up to a most', () => {
    assert.deepEqual(taxes('teleportation'), [10, 20, 30, 40, 50, 50, 50]);
  });

  it('is the same however often one has died', () => {
    assert.deepEqual(new Set(taxes('resurrection')), new Set([50]));
  });

  it('has dying cost more than a trip home', () => {
    assert.ok(taxOf({ on: 'resurrection' }) > taxOf({ on: 'teleportation' }));
  });
});
