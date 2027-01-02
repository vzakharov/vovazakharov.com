import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PORTALS, tileOf } from '../../floor';
import { maze } from '../../maze';
import { numberOf, tileNumbered, wallOfTile } from './portal-tiles';

const { first, last } = PORTALS;
const SEEDS = ['1', '8675309', '42'];

/** How many tiles floor `n` is across. */
const acrossOf = (n: number): bigint => 1n << BigInt(n - 3);

describe('the tiles of a floor', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}: are each numbered once, and found by their number`, () => {
      const rolled = maze({ seed, maze: 0 });
      for (const n of [first, 7, 8]) {
        const across = acrossOf(n);
        const numbers = new Set<bigint>();
        for (let i = 0n; i < across * across; i += 1n) {
          const tile = { x: i % across, y: i / across };
          const number = numberOf(rolled, n, tile);
          assert.ok(number >= 0n && number < across * across);
          assert.deepEqual(tileNumbered(rolled, n, number), tile);
          numbers.add(number);
        }
        assert.equal(BigInt(numbers.size), across * across);
      }
    });
  }

  it('are found by their number on deep floors', () => {
    const rolled = maze({ seed: '20261114', maze: 0 });
    for (const n of [40, 65, last]) {
      const count = acrossOf(n) ** 2n;
      for (const number of [0n, 1n, count / 7n, count / 2n, count - 1n]) {
        const tile = tileNumbered(rolled, n, number);
        assert.ok(tile.x < acrossOf(n) && tile.y < acrossOf(n));
        assert.equal(numberOf(rolled, n, tile), number);
      }
    }
  });

  it('are numbered apart in every world', () => {
    const orders = SEEDS.map((seed) => {
      const rolled = maze({ seed, maze: 0 });
      return Array.from({ length: 32 }, (_, x) =>
        numberOf(rolled, 8, { x: BigInt(x), y: 0n }),
      ).join(',');
    });
    assert.equal(new Set(orders).size, SEEDS.length);
  });

  it('each have a plain wall for a portal, named by a room of theirs', () => {
    const rolled = maze({ seed: '42', maze: 0 });
    for (const n of [first, 7]) {
      const across = acrossOf(n);
      for (let i = 0n; i < across * across; i += 1n) {
        const tile = { x: i % across, y: i / across };
        const wall = wallOfTile(rolled, n, tile);
        assert.equal(rolled.cutKind(n, wall), 'wall');
        assert.deepEqual(tileOf(wall), tile);
      }
    }
  });
});
