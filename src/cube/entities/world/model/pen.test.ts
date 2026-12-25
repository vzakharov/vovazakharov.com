import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import { hex, luminance } from '@/cube/shared/lib/colour';

import {
  chargeForPen,
  FIRST_PEN,
  inkOf,
  type LyingPen,
  PEN_SHAPES,
  penQuads,
} from './pen';
import { penPriceOf } from './price';
import type { Quad } from './quad';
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

describe('inkOf', () => {
  const HUES = Array.from({ length: 36 }, (_, i) => i * 10);

  it('is as light in every hue, from what paper shows well to short of black', () => {
    for (const depth of [0, 0.5, 1]) {
      const lights = HUES.map((hue) => luminance(hex(inkOf(hue, depth))));
      const [least, most] = [Math.min(...lights), Math.max(...lights)];
      assert.ok(most - least < 0.01, `${String(least)} to ${String(most)}`);
      assert.ok(most < 0.19 && least > 0.03);
    }
  });

  it('is of its hue', () => {
    const [red, green, blue] = [0, 120, 240].map((hue) => hex(inkOf(hue, 0.5)));
    assert.ok(red && red[0] > 3 * Math.max(red[1], red[2]));
    assert.ok(green && green[1] > 3 * Math.max(green[0], green[2]));
    assert.ok(blue && blue[2] > 3 * Math.max(blue[0], blue[1]));
  });

  it('darkens with its depth', () => {
    const [pale, dark] = [0, 1].map((depth) =>
      luminance(hex(inkOf(50, depth))),
    );
    assert.ok(pale !== undefined && dark !== undefined && pale > 3 * dark);
  });
});

describe('chargeForPen', () => {
  it('is its floor’s price, and nothing for a player’s first', () => {
    assert.equal(chargeForPen(LYING), penPriceOf(9));
    assert.equal(chargeForPen({ ...LYING, ...FIRST_PEN, isWelcome: true }), 0);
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
  }
});
