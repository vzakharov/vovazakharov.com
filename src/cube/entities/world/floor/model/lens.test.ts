import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import { laidBy } from '../../maze/index.test-only';
import { fixedDiceOf } from './dice';
import {
  type Lens,
  type Lenses,
  lenses,
  MOST_STRETCH,
  type Point,
} from './lens';
import { diceBy, FLOORS, somewhere } from './lens.test-kit';
import { BEYOND } from './owners';

/** How many times over the lens stretches the ground right at `(east, south)`. */
function steepness({ lensed }: Lenses, lens: Lens, [east, south]: Point) {
  const step = 1e-4;
  const at = lensed(lens, [east, south]);
  const [right, down] = [
    lensed(lens, [east + step, south]),
    lensed(lens, [east, south + step]),
  ];
  const across = ([x, y]: Point): Point => [
    Math.abs(x - at[0]) / step,
    Math.abs(y - at[1]) / step,
  ];
  const [a, b] = [across(right), across(down)];
  return Math.max(a[0] + b[0], a[1] + b[1]);
}

describe('the lens', () => {
  for (const [name, { push }] of diceBy('20261114')) {
    it(`stretches no place over its bound, dice ${name}`, () => {
      const random = mulberry32(7);
      const glass = lenses(push);
      for (const n of FLOORS) {
        for (let place = 0; place < 6; place += 1) {
          const lens = glass.lensAt(n, somewhere(random, n, 6n));
          for (let k = 0; k < 60; k += 1) {
            const [x, y] = [random() * 80, random() * 80];
            const steep = steepness(glass, lens, [x, y]);
            const bound = glass.stretchOver(lens, [
              x - 0.5,
              x + 0.5,
              y - 0.5,
              y + 0.5,
            ]);
            assert.ok(steep <= MOST_STRETCH + 1e-3, `floor ${n}: ${steep}`);
            assert.ok(steep <= bound + 1e-3, `floor ${n}: ${steep}, ${bound}`);
          }
        }
      }
    });

    it(`is undone, dice ${name}`, () => {
      const random = mulberry32(11);
      const { lensAt, lensed, unlensed } = lenses(push);
      for (const n of FLOORS) {
        const lens = lensAt(n, somewhere(random, n, 6n));
        const at: Point = [random() * 60, random() * 60];
        const back = lensed(lens, unlensed(lens, at));
        assert.ok(Math.hypot(back[0] - at[0], back[1] - at[1]) < 0.1);
      }
    });
  }
});

describe('two regions side by side', () => {
  for (const [name, dice] of diceBy('8675309')) {
    it(`always touch, dice ${name}`, () => {
      const world = { seed: '8675309', maze: 0 };
      const { regionOf } = laidBy(dice, fixedDiceOf(world), name);
      const random = mulberry32(3);
      for (const n of FLOORS) {
        const corner = somewhere(random, n, 5n);
        for (let i = 0n; i < 16n; i += 1n) {
          const at = { x: corner.x + (i % 4n), y: corner.y + i / 4n };
          const { cellStep, borders } = regionOf(n, at);
          for (const step of [BEYOND.east, BEYOND.south]) {
            const walls = borders.get(cellStep + step)?.length ?? 0;
            assert.ok(walls > 0, `floor ${n}: (${at.x}, ${at.y}) by ${step}`);
          }
        }
      }
    });
  }
});
