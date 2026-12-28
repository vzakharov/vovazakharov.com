import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import { hex } from '@/cube/shared/lib/colour';

import { FIRST_PEN, inkOf } from './pen-ink';

const STEPS = 10_000;

/** The inks of `kind`, each with its share of all pens of it. */
function sharesOf(kind: PenKind): ReadonlyMap<number, number> {
  const shares = new Map<number, number>();
  for (let step = 0; step < STEPS; step += 1) {
    const ink = inkOf(kind, step / STEPS);
    shares.set(ink, (shares.get(ink) ?? 0) + 1 / STEPS);
  }
  return shares;
}

/** What share of pens of `kind` is of an ink that `is` so, by its channels. */
const shareOf = (
  kind: PenKind,
  is: (red: number, green: number, blue: number) => boolean,
): number =>
  [...sharesOf(kind)]
    .filter(([ink]) => is(...hex(ink)))
    .reduce((sum, [, share]) => sum + share, 0);

const isGrey = (...rgb: number[]): boolean =>
  Math.max(...rgb) - Math.min(...rgb) < 0.05;
const isBlack = (...rgb: number[]): boolean =>
  isGrey(...rgb) && Math.max(...rgb) < 0.2;

describe('inkOf', () => {
  it('has an ink for the first and the last pen of every kind, and none past it', () => {
    for (const kind of PEN_KINDS) {
      assert.ok(Number.isInteger(inkOf(kind, 0)));
      assert.ok(Number.isInteger(inkOf(kind, 1 - 2 ** -32)));
      assert.throws(() => inkOf(kind, 1), RangeError);
    }
  });

  it('is blue or black in most ballpoints, the blue one the first pen’s', () => {
    const blue = sharesOf('ballpoint').get(FIRST_PEN.ink) ?? 0;
    const black = shareOf('ballpoint', isBlack);
    assert.ok(blue > black && blue + black > 0.7);
    const red = shareOf('ballpoint', (r, g, b) => r > 2 * Math.max(g, b));
    const green = shareOf('ballpoint', (r, g, b) => g > 1.5 * Math.max(r, b));
    assert.ok(red > green && green > 0.05);
  });

  it('is one of the usual four in nine markers of ten, each as likely', () => {
    const shares = [...sharesOf('marker').values()].toSorted((a, b) => b - a);
    const [usual, odd] = [shares.slice(0, 4), shares.slice(4)];
    assert.ok(Math.max(...usual) - Math.min(...usual) < 0.001);
    assert.ok(Math.min(...usual) > 0.2);
    assert.ok(odd.length > 0 && Math.max(...odd) < 0.04);
  });

  it('is a grey of graphite in over half of the pencils, and a colour in the rest', () => {
    const graphite = shareOf('pencil', isGrey);
    assert.ok(graphite > 0.5 && graphite < 0.75, String(graphite));
  });

  it('is any of a full box of crayons alike, a yellow one among them', () => {
    const shares = sharesOf('crayon');
    assert.ok(shares.size >= 24);
    assert.ok(Math.max(...shares.values()) < 1.02 / shares.size);
    assert.ok(shareOf('crayon', (r, g, b) => r > 0.9 && g > 0.8 && b < 0.1));
  });
});
