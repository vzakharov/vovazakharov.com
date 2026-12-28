import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';

import type { Quad } from '../../room';
import { capAt, type LyingPen, penQuads, purchaseOfPen } from './pen';
import { PEN_SHAPES } from './pen-build';
import { FIRST_PEN } from './pen-ink';
import { priceOf } from './price';
import { lyingAt } from './takeable';

const INK = 0x90_10_40;

const LYING: LyingPen = {
  room: { n: 9, x: 1n, y: 2n },
  at: [0.4, 0.15, 0.6],
  yaw: 0.7,
  as: 'pen',
  kind: 'ballpoint',
  ink: INK,
};

describe('purchaseOfPen', () => {
  it('is its floor’s price, and nothing for a player’s first', () => {
    assert.equal(priceOf(...purchaseOfPen(LYING)), priceOf('pen', 9));
    assert.equal(
      priceOf(...purchaseOfPen({ ...LYING, ...FIRST_PEN, isWelcome: true })),
      0,
    );
  });
});

describe('penQuads', () => {
  const [x, y, z] = LYING.at;
  const [cos, sin] = [Math.cos(LYING.yaw), Math.sin(LYING.yaw)];
  const quadsOf = (kind: PenKind, drawn = 0): Quad[] => {
    const pen = { ...LYING, kind };
    return penQuads(lyingAt(pen), 1, LYING.room, pen, { drawn });
  };
  /** How far each corner of `quads` is along the pen from its middle. */
  const alongOf = (quads: readonly Quad[]): number[] =>
    quads.flatMap(({ corners }) =>
      corners.map(([u, , v]) => (u - x) * cos + (v - z) * sin),
    );
  const spanOf = (of: readonly number[]) => Math.max(...of) - Math.min(...of);

  for (const kind of PEN_KINDS) {
    const { long, wide, capFrom } = PEN_SHAPES[kind];

    it(`has a ${kind} lie on what it is on, along its yaw, as long and as wide as it says`, () => {
      const corners = quadsOf(kind).flatMap((quad) => quad.corners);
      const across = corners.map(([u, , v]) => (v - z) * cos - (u - x) * sin);
      const heights = corners.map(([, height]) => height - y);
      assert.ok(Math.abs(spanOf(alongOf(quadsOf(kind))) - long) < 1e-9);
      assert.ok(Math.abs(spanOf(across) - wide) < 1e-9);
      assert.ok(Math.min(...heights) > -1e-9);
      assert.ok(Math.max(...heights) < 1.3 * wide);
    });

    it(`has a ${kind} show its ink, its cap on or off`, () => {
      for (const drawn of [0, 1]) {
        assert.ok(quadsOf(kind, drawn).some(({ paint }) => paint === INK));
      }
    });

    it(`has a ${kind}’s cap, if it has one, come off on along it`, () => {
      const comes =
        spanOf(alongOf(quadsOf(kind, 1))) - spanOf(alongOf(quadsOf(kind)));
      assert.equal(comes > (1 - (capFrom ?? 1)) * long, capFrom !== null);
    });

    it(`has the middle of a ${kind}’s cap, if it has one, where capAt says`, () => {
      for (const drawn of [0, 0.4, 1]) {
        const at = capAt(kind, { drawn });
        if (at === null || capFrom === null) {
          assert.equal(at, capFrom);
          continue;
        }
        const end = Math.max(...alongOf(quadsOf(kind, drawn))) / long + 0.5;
        assert.ok(Math.abs(end - (1 - capFrom) / 2 - at) < 1e-9);
      }
    });
  }
});
