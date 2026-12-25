import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hex, luminance } from '@/cube/shared/lib/colour';

import {
  BALLPOINT_BLUE,
  chargeForPen,
  inkOf,
  type LyingPen,
  PEN_SIZE,
  penQuads,
} from './pen';
import { penPriceOf } from './price';

const LYING: LyingPen = {
  room: { n: 9, x: 1n, y: 2n },
  at: [0.4, 0.15, 0.6],
  yaw: 0.7,
  ink: 0x90_10_40,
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
    const first = { ...LYING, ink: BALLPOINT_BLUE, isWelcome: true } as const;
    assert.equal(chargeForPen(first), 0);
  });
});

describe('penQuads', () => {
  const corners = penQuads(LYING).flatMap((quad) => quad.corners);
  const [x, y, z] = LYING.at;
  const [cos, sin] = [Math.cos(LYING.yaw), Math.sin(LYING.yaw)];

  it('lies on what it is on, along its yaw, as long and as wide as it says', () => {
    const along = corners.map(([u, , v]) => (u - x) * cos + (v - z) * sin);
    const across = corners.map(([u, , v]) => (v - z) * cos - (u - x) * sin);
    const heights = corners.map(([, height]) => height - y);
    const spans = (of: readonly number[]) => Math.max(...of) - Math.min(...of);
    assert.ok(Math.abs(spans(along) - PEN_SIZE.long) < 1e-9);
    assert.ok(Math.abs(spans(across) - PEN_SIZE.wide) < 1e-9);
    assert.ok(Math.min(...heights) > -1e-9);
    assert.ok(Math.max(...heights) < 1.3 * PEN_SIZE.wide);
  });

  it('shows its ink', () => {
    assert.ok(penQuads(LYING).some(({ paint }) => paint === LYING.ink));
  });
});
