import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Point } from '@/scene/shared/lib/plane';

import { CORNERS } from '@/cube/entities/world';

import { litBehind, type LitShape, outlineOf, slopeAt } from './lit-shape';

const SQUARE = { left: 30, top: 50, side: 20 };
const WHOLE: LitShape = {
  left: 30,
  top: 50,
  width: 20,
  height: 20,
  within: [],
};

/** The area of a shape, above zero where its corners go round clockwise. */
const areaOf = (shape: readonly Point[]): number =>
  shape
    .map(({ x, y }, i) => {
      const next = shape[(i + 1) % shape.length] ?? { x, y };
      return (x * next.y - next.x * y) / 2;
    })
    .reduce((sum, part) => sum + part, 0);

const assertNear = (one: number, other: number): void => {
  assert.ok(Math.abs(one - other) < 1e-9, `${String(one)} ${String(other)}`);
};

describe('light by a slanted wall', () => {
  it('is a whole box where none is', () => {
    assertNear(areaOf(outlineOf(WHOLE)), 400);
  });

  it('is parted along it between the room and the corner behind it', () => {
    for (const corner of CORNERS) {
      const cut = { at: SQUARE, corner };
      const room = outlineOf({ ...WHOLE, within: [slopeAt(cut, 0)] });
      const behind = outlineOf(litBehind(cut, 0));
      assert.deepEqual([room.length, behind.length], [5, 3]);
      assertNear(areaOf(room), 350);
      assertNear(areaOf(behind), 50);
    }
  });

  it('stops as far off it on either side, and as far past the corner’s sides', () => {
    const off = 0.15;
    for (const corner of CORNERS) {
      const cut = { at: SQUARE, corner };
      const room = outlineOf({ ...WHOLE, within: [slopeAt(cut, off)] });
      const leg = 1 / 2 + off * Math.SQRT2;
      assertNear(areaOf(room), 400 * (1 - leg ** 2 / 2));
      const behind = outlineOf(litBehind(cut, off));
      assert.equal(behind.length, 3);
      assertNear(
        areaOf(behind),
        (400 * (1 / 2 - off * Math.SQRT2 + 2 * off) ** 2) / 2,
      );
    }
  });

  it('loses each corner that has one', () => {
    const within = CORNERS.map((corner) => slopeAt({ at: SQUARE, corner }, 0));
    assertNear(areaOf(outlineOf({ ...WHOLE, within })), 200);
  });
});
