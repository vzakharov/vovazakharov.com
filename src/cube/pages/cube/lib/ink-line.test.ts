import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Point } from '@/scene/shared/lib/plane';

import { dabAt, draggedFrom, type Laid, type Place } from './ink-line';
import { NIBS } from './ink-nibs';

const LAID: Laid = { nib: NIBS.marker, hop: 2, bold: 1 };
const CORNER: readonly Point[] = [
  { x: 100, y: 100 },
  { x: 150, y: 100 },
  { x: 150, y: 150 },
];

/** Where the edge of the nib on one `side` is, at each of `places`: -1 its left, 1 its right. */
const edgeOf = (places: readonly Place[], side: -1 | 1): Point[] =>
  places.map(({ x, y, acrossX, acrossY, width }) => ({
    x: x + (side * acrossX * width) / 2,
    y: y + (side * acrossY * width) / 2,
  }));

/** The farthest one of `points` is from the one before it. */
const widest = (points: readonly Point[]): number =>
  Math.max(
    ...points
      .slice(1)
      .map(({ x, y }, i) =>
        Math.hypot(x - (points[i]?.x ?? x), y - (points[i]?.y ?? y)),
      ),
  );

describe('draggedFrom', () => {
  const [first, second] = [0, 1].map((i) => draggedFrom(CORNER, i, LAID));

  it('starts and ends round, either side going half of the way', () => {
    assert.ok(first && second);
    for (const [side, starts, ends] of [
      [-1, first.left, second.left],
      [1, first.right, second.right],
    ] as const) {
      const [start] = starts;
      const end = ends.at(-1);
      const [from, to] = [edgeOf(starts, side)[0], edgeOf(ends, side).at(-1)];
      assert.ok(start && end && from && to);
      assert.ok(Math.abs(from.x - (100 - start.width / 2)) < 1e-6);
      assert.ok(Math.abs(to.y - (150 + end.width / 2)) < 1e-6);
    }
  });

  it('goes round the outside of a corner with no gap, and not round the inside', () => {
    assert.ok(first && second);
    const outside = [...edgeOf(first.left, -1), ...edgeOf(second.left, -1)];
    assert.ok(widest(outside) < 2 * LAID.hop);
    assert.ok(second.left.length > second.right.length);
  });

  it('goes nowhere past the last point', () => {
    assert.deepEqual(draggedFrom(CORNER, 2, LAID), { left: [], right: [] });
  });
});

describe('dabAt', () => {
  it('goes all the way round one point, as wide as a slow nib', () => {
    const round = edgeOf(dabAt({ x: 60, y: 70 }, LAID), 1);
    const [from, to] = [round[0], round.at(-1)];
    assert.ok(from && to && Math.hypot(from.x - to.x, from.y - to.y) < 1e-9);
    assert.ok(widest(round) <= LAID.hop);
    for (const { x, y } of round) {
      const off = Math.hypot(x - 60, y - 70);
      assert.ok(Math.abs(off - NIBS.marker.wide.slow / 2) < 1e-9);
    }
  });
});
