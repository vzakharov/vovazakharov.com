import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isListed, LISTED, ranked } from './scores';

/** A table with `length` scores on it, 10 the least of them. */
const tableOf = (length: number) =>
  ranked(Array.from({ length }, (_, nth) => ({ score: 10 * (nth + 1), nth })));

describe('a table of scores', () => {
  it('has the best first, and of two alike the earlier', () => {
    const rows = [
      { score: 20, nth: 0 },
      { score: 30, nth: 1 },
      { score: 20, nth: 2 },
    ];
    assert.deepEqual(
      ranked(rows).map(({ nth }) => nth),
      [1, 0, 2],
    );
    const [last] = tableOf(LISTED + 1).slice(-1);
    assert.deepEqual(last, { score: 20, nth: 1 });
  });

  it('has a place for any score while one is free, but for none at all', () => {
    for (const rows of [tableOf(0), tableOf(LISTED - 1)]) {
      assert.ok(isListed(rows, 1));
      assert.ok(!isListed(rows, 0));
    }
  });

  it('has a place once it is full for a score that beats its last alone', () => {
    const rows = tableOf(LISTED);
    assert.ok(!isListed(rows, 10));
    assert.ok(isListed(rows, 11));
  });
});
