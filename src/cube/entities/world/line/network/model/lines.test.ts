import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Border,
  borderBetween,
  type Corner,
  isInTown,
  placeOfCorner,
  TOWN,
} from '../../grid';
import { gateBy, type Pass, type Town, townBy } from './lines';

const TOWNS: readonly Town[] = Array.from({ length: 50 }, (_, nth) => {
  const gate = (side: number): number => gateBy(7919 * nth + side);
  return townBy(6271 * nth, {
    west: gate(1),
    east: gate(2),
    north: gate(3),
    south: gate(4),
  });
});

/** The steps a line comes to a corner by and leaves it by; null where it ends there. */
const stepsAt = ({
  line,
  nthCorner: nth,
}: Pass): readonly [number, number] | null => {
  const [before, at, after] = [-1, 0, 1].map((by) => line.corners[nth + by]);
  return before === undefined || at === undefined || after === undefined
    ? null
    : [at - before, after - at];
};

describe('the lines of a town', () => {
  it('have a border to themselves, and go from corner to corner next to it', () => {
    for (const { lines } of TOWNS) {
      const laid = new Set<Border>();
      for (const { corners } of lines) {
        for (const [nth, corner] of corners.slice(1).entries()) {
          const before = corners[nth] ?? Number.NaN;
          const [x, y] = placeOfCorner(corner);
          const [px, py] = placeOfCorner(before);
          assert.equal(Math.abs(x - px) + Math.abs(y - py), 1);
          const border = borderBetween(before, corner);
          assert.ok(!laid.has(border));
          laid.add(border);
        }
      }
    }
  });

  it('never cross: of two that go on past one corner, both turn there', () => {
    for (const { at } of TOWNS) {
      for (const passes of at.values()) {
        const past = passes
          .map((pass) => stepsAt(pass))
          .filter((by) => by !== null);
        if (past.length > 1) assert.ok(past.every(([by, on]) => by !== on));
      }
    }
  });

  it('go past no corner twice', () => {
    for (const { lines } of TOWNS) {
      for (const { corners } of lines)
        assert.equal(new Set(corners).size, corners.length);
    }
  });

  it('are all one network', () => {
    for (const { lines, at } of TOWNS) {
      const met = new Set<Corner>(lines[0]?.corners);
      for (const corner of met) {
        for (const { line } of at.get(corner) ?? [])
          for (const on of line.corners) met.add(on);
      }
      assert.equal(met.size, at.size);
    }
  });

  it('cross each side of it once, and straight', () => {
    for (const { lines } of TOWNS) {
      const ends = lines.flatMap(({ corners }) =>
        [corners, corners.toReversed()].map(([end = 0, next = 0]) => ({
          end,
          next,
        })),
      );
      const out = ends.filter(({ end }) => !isInTown(end));
      assert.equal(out.length, 4);
      for (const { end, next } of out) {
        assert.ok(isInTown(next));
        const along = placeOfCorner(end).filter((on) => on % TOWN !== 0);
        assert.equal(along.length, 1);
      }
    }
  });
});
