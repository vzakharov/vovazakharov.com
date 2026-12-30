import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { box, type Room } from '@/cube/entities/world';

import { againstWall, carriedQuads } from '../lib/carry';
import {
  boundsOf,
  boxed,
  column,
  crowds,
  overlap,
  turnedBounds,
} from './bounds';

const room: Room = { n: 4, x: 3n, y: 5n };

/** A block 0.2 long and 0.1 deep against `wall`, `start` along it. */
const blockOn = (wall: number, start: number) => {
  const { point, direction } = againstWall(wall, start, 0);
  const block = box(
    [0, 0, 0],
    [
      [0.2, 0, 0],
      [0, 0.1, 0],
      [0, 0, 0.1],
    ],
    room,
    'wood',
  );
  return boundsOf(carriedQuads(block, point, direction), true);
};

describe('overlap', () => {
  it('tells apart two things aslant whose boxes would meet', () => {
    const [first, second] = [blockOn(4, 0.1), blockOn(4, 0.31)];
    assert.ok(!overlap(first, second));
    assert.ok(overlap(first, blockOn(4, 0.29)));
    // By their boxes alone they do.
    const square = ({ least, most }: typeof first) =>
      column(least[0], least[2], most[0], most[2]);
    assert.ok(overlap(square(first), square(second)));
  });

  it('holds a thing against a slanted wall to its line and no nearer', () => {
    const line = 1.5 * Math.SQRT1_2;
    assert.ok(Math.abs(blockOn(4, 0.1).most[3] - line) < 1e-12);
    assert.ok(Math.abs(blockOn(4, 0.1).least[3] - (line - 0.1)) < 1e-12);
  });
});

describe('turnedBounds', () => {
  it('takes what stands by one wall to the same place by the next', () => {
    for (const first of [0, 4]) {
      for (const on of [1, 2, 3]) {
        const [there, carried] = [
          turnedBounds(blockOn(first, 0.13), on),
          blockOn(first + on, 0.13),
        ];
        for (const way of [0, 1, 2, 3, 4] as const) {
          assert.ok(Math.abs(there.least[way] - carried.least[way]) < 1e-12);
          assert.ok(Math.abs(there.most[way] - carried.most[way]) < 1e-12);
        }
      }
    }
  });
});

describe('crowds', () => {
  const stands = boxed([0.4, 0, 0.02], [0.6, 0.3, 0.1]);
  const hung = (x: number) => boxed([x, 0.25, 0.014], [x + 0.1, 0.4, 0.02]);

  it('is of a thing hung over or beside one that stands', () => {
    assert.ok(crowds(hung(0.45), stands));
    assert.ok(crowds(stands, hung(0.62)));
    assert.ok(!crowds(hung(0.8), stands));
  });

  it('is of neither two that hang nor two that stand', () => {
    assert.ok(!crowds(hung(0.45), hung(0.5)));
    assert.ok(!crowds(stands, stands));
  });
});
