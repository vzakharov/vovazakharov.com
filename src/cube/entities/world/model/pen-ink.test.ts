import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import { hex, luminance } from '@/cube/shared/lib/colour';

import { inkOf } from './pen-ink';

const HUES = Array.from({ length: 36 }, (_, i) => i * 10);

/** The least and the most light the inks of `kind`, `depth` deep, give back. */
function lightsOf(kind: PenKind, depth: number): [least: number, most: number] {
  const lights = HUES.map((hue) => luminance(hex(inkOf(kind, hue, depth))));
  return [Math.min(...lights), Math.max(...lights)];
}

describe('inkOf', () => {
  for (const kind of PEN_KINDS) {
    it(`is as light in every hue of a ${kind}, from what paper shows well to short of black`, () => {
      for (const depth of [0, 0.5, 1]) {
        const [least, most] = lightsOf(kind, depth);
        assert.ok(most - least < 0.012, `${String(least)} to ${String(most)}`);
        assert.ok(most < 0.25 && least > 0.025);
      }
    });

    it(`is of its hue in a ${kind}`, () => {
      const [red, green, blue] = [0, 120, 240].map((hue) =>
        hex(inkOf(kind, hue, 0.5)),
      );
      assert.ok(red && red[0] > 3 * Math.max(red[1], red[2]));
      assert.ok(green && green[1] > 3 * Math.max(green[0], green[2]));
      assert.ok(blue && blue[2] > 3 * Math.max(blue[0], blue[1]));
    });

    it(`darkens with its depth in a ${kind}`, () => {
      assert.ok(lightsOf(kind, 0)[0] > 3 * lightsOf(kind, 1)[1]);
    });
  }

  it('goes over into graphite in a pencil alone', () => {
    for (const kind of PEN_KINDS) {
      const darkest = hex(inkOf(kind, 0, 1));
      const isGrey = Math.max(...darkest) - Math.min(...darkest) < 0.05;
      assert.equal(isGrey, kind === 'pencil');
    }
  });
});
