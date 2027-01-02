import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Corner } from '../../grid';
import { joined, type Line } from './line';

const lineBy = (
  corners: readonly Corner[],
  stops: readonly number[],
): Line => ({
  corners,
  stops: new Set(stops),
});

/** The corners `lines` have stations at. */
const stationsOf = (lines: readonly Line[]): Set<Corner> =>
  new Set(
    lines.flatMap(({ corners, stops }) =>
      corners.filter((_, nth) => stops.has(nth)),
    ),
  );

const FIRST = lineBy([1, 2, 3, 4], [0, 2, 3]);

describe('two lines that end at one corner', () => {
  for (const [how, line, other] of [
    ['on from', FIRST, lineBy([4, 5, 6], [0, 2])],
    ['back from', FIRST, lineBy([6, 5, 4], [0, 2])],
    [
      'from the first corner of',
      lineBy([4, 3, 2, 1], [0, 1, 3]),
      lineBy([4, 5, 6], [0, 2]),
    ],
  ] as const) {
    it(`are one, the other going ${how} the first, every station where it was`, () => {
      const [one, ...rest] = joined([line, other]);
      assert.ok(one !== undefined && rest.length === 0);
      assert.deepEqual(one.corners, [1, 2, 3, 4, 5, 6]);
      assert.deepEqual(stationsOf([one]), stationsOf([line, other]));
      assert.deepEqual(stationsOf([one]), new Set([1, 3, 4, 6]));
    });
  }

  it('leave a third that ends there to end at a line', () => {
    const third = lineBy([9, 8, 4], [0, 2]);
    const lines = joined([FIRST, lineBy([4, 5], [0, 1]), third]);
    assert.deepEqual(
      lines.map(({ corners }) => corners),
      [[1, 2, 3, 4, 5], third.corners],
    );
  });

  it('are joined on and on', () => {
    const lines = [lineBy([7, 8], [0, 1]), FIRST, lineBy([7, 6, 4], [0, 2])];
    assert.deepEqual(
      joined(lines).map(({ corners }) => corners),
      [[1, 2, 3, 4, 6, 7, 8].toReversed()],
    );
  });

  it('stay two where another goes on, or where they meet again', () => {
    const second = lineBy([4, 5, 6], [0, 2]);
    for (const lines of [
      [FIRST, second, lineBy([8, 4, 9], [0, 1, 2])],
      [FIRST, lineBy([4, 5, 1], [0, 2])],
      [FIRST, lineBy([4, 5, 2], [0, 2])],
    ]) {
      assert.deepEqual(joined(lines), lines);
    }
  });
});
